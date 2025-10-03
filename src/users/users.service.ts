import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from './user.entity';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly usersRepo: Repository<User>,
  ) {}

  findByEmail(email: string) {
    return this.usersRepo.findOne({ where: { email: email.toLowerCase() } });
  }

  findById(id: string) {
    return this.usersRepo.findOne({ where: { id } });
  }

  async createLocalUser(params: {
    email: string;
    phone?: string;
    name?: string;
  }) {
    const user = this.usersRepo.create({
      email: params.email,
      phone: params.phone || null,
      name: params.name || null,
    });
    return this.usersRepo.save(user);
  }

  async linkGoogle(params: {
    email: string;
    googleId: string;
    name?: string;
    fullName?: string;
    avatarUrl?: string;
  }) {
    let user = await this.findByEmail(params.email);
    if (!user) {
      user = this.usersRepo.create({
        email: params.email,
        googleId: params.googleId,
        name: params.name || null,
        fullName: params.fullName || params.name || null,
        avatarUrl: params.avatarUrl || null,
        emailVerified: true,
      });
    } else {
      user.googleId = params.googleId;
      if (!user.name && params.name) user.name = params.name;
      if (!user.fullName && (params.fullName || params.name))
        user.fullName = params.fullName || params.name || null;
      if (!user.avatarUrl && params.avatarUrl)
        user.avatarUrl = params.avatarUrl;
      user.emailVerified = true;
    }
    return this.usersRepo.save(user);
  }

  async markEmailVerified(userId: string) {
    await this.usersRepo.update({ id: userId }, { emailVerified: true });
  }
}
