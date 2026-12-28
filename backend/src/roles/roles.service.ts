import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class RolesService {
  constructor(private readonly prisma: PrismaService) {}

  findAll() {
    return this.prisma.role.findMany({
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        code: true,
        nameAr: true,
        nameEn: true,
        description: true,
        _count: {
          select: { users: true },
        },
      },
    });
  }
}
