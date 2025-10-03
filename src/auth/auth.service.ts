import { BadRequestException, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UsersService } from '../users/users.service';
import { EmailVerificationToken } from './email-verification.entity';
import { randomBytes } from 'crypto';
import dayjs from 'dayjs';
import { MailerService } from '../mailer/mailer.service';
import { Entity, PrimaryGeneratedColumn, ManyToOne, Column, CreateDateColumn } from 'typeorm';
import { User } from '../users/user.entity';

@Entity('magic_login_tokens')
export class MagicLoginToken {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  user: User;

  @Column({ type: 'varchar', length: 255, unique: true })
  token: string;

  @Column({ type: 'datetime' })
  expiresAt: Date;

  @CreateDateColumn()
  createdAt: Date;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    @InjectRepository(EmailVerificationToken)
    private readonly emailTokenRepo: Repository<EmailVerificationToken>,
    private readonly mailer: MailerService,
  ) {}

  async register(params: { email: string; phone?: string; name?: string }) {
    const existed = await this.usersService.findByEmail(params.email);
    if (existed) throw new BadRequestException('Email đã tồn tại');
    const user = await this.usersService.createLocalUser(params);
    await this.sendVerificationEmail(user.id, user.email);
    return { id: user.id, email: user.email };
  }

  // Passwordless: gửi magic link qua email
  async requestMagicLink(email: string) {
    const user = await this.usersService.findByEmail(email);
    if (!user) throw new BadRequestException('Email chưa đăng ký');
    const token = await this.createMagicToken(user.id);
    const base = process.env.WEB_MAGIC_LOGIN_URL || 'http://localhost:3000/magic-login';
    const url = `${base}?token=${encodeURIComponent(token)}`;
    await this.mailer.sendMail({ to: email, subject: 'Đăng nhập nhanh', html: `<p>Nhấn để đăng nhập: <a href="${url}">${url}</a></p>` });
    return { ok: true };
  }

  async sendVerificationEmail(userId: string, email: string) {
    const token = randomBytes(24).toString('hex');
    const expiresAt = dayjs().add(1, 'day').toDate();
    const entity = this.emailTokenRepo.create({ token, user: { id: userId } as any, expiresAt });
    await this.emailTokenRepo.save(entity);
    const verifyUrlBase = process.env.WEB_VERIFY_URL || 'http://localhost:3000/verify-email';
    const verifyUrl = `${verifyUrlBase}?token=${encodeURIComponent(token)}`;
    await this.mailer.sendMail({
      to: email,
      subject: 'Xác minh email tài khoản',
      html: `<p>Nhấn vào liên kết để xác minh email: <a href="${verifyUrl}">${verifyUrl}</a></p>`,
    });
    return true;
  }

  async verifyEmailByToken(token: string) {
    const found = await this.emailTokenRepo.findOne({ where: { token }, relations: { user: true } });
    if (!found) throw new BadRequestException('Token không hợp lệ');
    if (dayjs(found.expiresAt).isBefore(dayjs())) throw new BadRequestException('Token đã hết hạn');
    await this.usersService.markEmailVerified(found.user.id);
    await this.emailTokenRepo.delete({ id: found.id });
    return { ok: true };
  }

  private async createMagicToken(userId: string) {
    const token = randomBytes(24).toString('hex');
    const expiresAt = dayjs().add(10, 'minute').toDate();
    const entity = this.emailTokenRepo.manager.create(MagicLoginToken, { token, user: { id: userId } as any, expiresAt });
    await this.emailTokenRepo.manager.save(entity);
    return token;
  }

  async loginWithMagicToken(token: string) {
    const repo = this.emailTokenRepo.manager.getRepository(MagicLoginToken);
    const found = await repo.findOne({ where: { token }, relations: { user: true } });
    if (!found) throw new BadRequestException('Token không hợp lệ');
    if (dayjs(found.expiresAt).isBefore(dayjs())) throw new BadRequestException('Token đã hết hạn');
    const jwt = await this.jwtService.signAsync({ sub: found.user.id });
    await repo.delete({ id: found.id });
    return { accessToken: jwt, user: { id: found.user.id, email: found.user.email } };
  }
}


