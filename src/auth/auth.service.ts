import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AuthService {
  constructor(private prisma: PrismaService) {}

  async validateUser(auth0Id: string, email: string, orgId: string) {
    // Buscar usuario por auth0Id
    let user = await this.prisma.user.findUnique({
      where: { auth0Id },
      include: { tenant: true },
    });

    // Si no existe por auth0Id, buscar por email y asociar
    if (!user) {
      const tenant = await this.prisma.tenant.findUnique({
        where: { auth0OrgId: orgId },
      });

      if (tenant) {
        user = await this.prisma.user.findFirst({
          where: { email, tenantId: tenant.id },
          include: { tenant: true },
        });

        // Si existe por email pero sin auth0Id, vincularlo
        if (user && !user.auth0Id) {
          user = await this.prisma.user.update({
            where: { id: user.id },
            data: {
              auth0Id,
              lastLoginAt: new Date(),
            },
            include: { tenant: true },
          });
        }
      }
    } else {
      // Actualizar último login
      await this.prisma.user.update({
        where: { id: user.id },
        data: { lastLoginAt: new Date() },
      });
    }

    return user;
  }
}