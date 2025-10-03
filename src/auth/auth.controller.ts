import { Body, Controller, Get, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { IsEmail, IsNotEmpty, IsOptional, IsString, Length } from 'class-validator';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { GoogleAuthGuard } from './guards/google-auth.guard';
import { JwtService } from '@nestjs/jwt';

class RegisterDto {
  @IsEmail()
  email: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsString()
  name?: string;
}

class RequestMagicDto {
  @IsEmail()
  email: string;
}

class MagicLoginDto {
  @IsString()
  @IsNotEmpty()
  token: string;
}

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService, private readonly jwt: JwtService) {}

  @Post('register')
  register(@Body() body: RegisterDto) {
    return this.authService.register(body);
  }

  @Post('login/request-link')
  requestMagic(@Body() body: RequestMagicDto) {
    return this.authService.requestMagicLink(body.email);
  }

  @Post('login/magic')
  magicLogin(@Body() body: MagicLoginDto) {
    return this.authService.loginWithMagicToken(body.token);
  }

  @Get('verify-email')
  verifyEmail(@Query('token') token: string) {
    return this.authService.verifyEmailByToken(token);
  }

  @Get('google')
  @UseGuards(GoogleAuthGuard)
  googleAuth() {
    return true;
  }

  @Get('google/callback')
  @UseGuards(GoogleAuthGuard)
  googleCallback(@Req() req: any) {
    const user = req.user as any;
    const token = this.jwt.sign({ sub: user.id });
    return { accessToken: token, user };
  }

  @Get('profile')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  profile() {
    return { ok: true };
  }
}


