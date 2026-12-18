import { Controller, Get, Post, Req, Res, UnauthorizedException } from "@nestjs/common";
import type { Request, Response } from "express";
import passport from "passport";
import Discord = require("passport-discord");
import { AuthService } from "./auth.service";
import {
  clearSessionCookieHeader,
  readCookieValue,
  SESSION_COOKIE_NAME,
  sessionCookieHeader
} from "./auth.security";

@Controller("auth")
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Get("discord")
  startDiscordSignIn(@Req() req: Request, @Res() res: Response): void {
    try {
      this.auth.assertOAuthConfigured();
      passport.authenticate("discord", { scope: ["identify"], session: false })(req, res, (error?: Error) => {
        if (error && !res.headersSent) {
          res.status(503).json({ message: "Discord giriş akışı başlatılamadı." });
        } else if (!res.headersSent) {
          res.status(503).json({ message: "Discord giriş akışı başlatılamadı." });
        }
      });
    } catch {
      if (!res.headersSent) res.status(503).json({ message: "Discord ile giriş sunucuda henüz yapılandırılmadı." });
    }
  }

  @Get("discord/callback")
  completeDiscordSignIn(@Req() req: Request, @Res() res: Response): void {
    try {
      this.auth.assertOAuthConfigured();
    } catch {
      res.status(503).json({ message: "Discord ile giriş sunucuda henüz yapılandırılmadı." });
      return;
    }

    let handled = false;
    const fail = (): void => {
      if (handled || res.headersSent) return;
      handled = true;
      res.redirect(303, this.auth.getPublicSiteUrl() + "/?auth=failed");
    };

    passport.authenticate(
      "discord",
      { session: false },
      (error: unknown, user: Express.User | false | null) => {
        if (error || !user) {
          fail();
          return;
        }
        handled = true;
        const profile = user as Discord.Profile;
        const previousToken = readCookieValue(req.headers.cookie, SESSION_COOKIE_NAME);
        const userAgent = typeof req.headers["user-agent"] === "string" ? req.headers["user-agent"] : undefined;

        void this.auth.completeSignIn(profile, previousToken, userAgent).then(
          (result) => {
            if (res.headersSent) return;
            res.append("Set-Cookie", sessionCookieHeader(result.token, process.env.NODE_ENV === "production"));
            res.redirect(303, this.auth.getPublicSiteUrl() + "/studio?auth=success");
          },
          () => {
            handled = false;
            fail();
          }
        );
      }
    )(req, res, () => fail());
  }

  @Get("me")
  async me(@Req() req: Request) {
    const token = readCookieValue(req.headers.cookie, SESSION_COOKIE_NAME);
    return { user: await this.auth.currentUser(token) };
  }

  @Post("logout")
  async logout(@Req() req: Request, @Res() res: Response): Promise<void> {
    const token = readCookieValue(req.headers.cookie, SESSION_COOKIE_NAME);
    if (token) this.auth.assertTrustedOrigin(req.headers.origin);
    try {
      await this.auth.logout(token);
      res.append("Set-Cookie", clearSessionCookieHeader(process.env.NODE_ENV === "production"));
      res.status(204).send();
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        res.status(401).json({ message: "Oturum geçersiz." });
        return;
      }
      throw error;
    }
  }
}
