import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy, VerifyCallback } from 'passport-google-oauth20';
import { UsersService } from '../../users/users.service';

@Injectable()
export class GoogleStrategy extends PassportStrategy(Strategy, 'google') {
  constructor(private readonly usersService: UsersService) {
    super({
      clientID: process.env.GOOGLE_CLIENT_ID || '',
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
      callbackURL:
        process.env.GOOGLE_CALLBACK_URL ||
        'http://localhost:3000/auth/google/callback',
      scope: ['email', 'profile'],
    });
  }

  async validate(
    accessToken: string,
    refreshToken: string,
    profile: any,
    done: VerifyCallback,
  ) {
    const email = profile.emails?.[0]?.value;
    const googleId = profile.id;
    const name = profile.displayName;
    const avatarUrl = profile.photos?.[0]?.value;
    const fullName =
      [profile.name?.givenName, profile.name?.familyName]
        .filter(Boolean)
        .join(' ') || name;
    if (!email)
      return done(new Error('Google không cung cấp email'), undefined);
    const user = await this.usersService.linkGoogle({
      email,
      googleId,
      name,
      fullName,
      avatarUrl,
    });
    return done(null, {
      id: user.id,
      email: user.email,
      name: user.name,
      fullName: user.fullName,
      avatarUrl: user.avatarUrl,
    });
  }
}
