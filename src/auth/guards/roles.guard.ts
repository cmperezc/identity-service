import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredPermissions = this.reflector.get<string[]>('permissions', context.getHandler());

    // Si no hay permisos requeridos, dejar pasar
    if (!requiredPermissions || requiredPermissions.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user || !user.auth0Id) {
      throw new ForbiddenException('User not authenticated');
    }

    // Buscar el usuario en la BD para obtener su rol
    const dbUser = await this.prisma.user.findUnique({
      where: { auth0Id: user.auth0Id },
    });

    if (!dbUser || !dbUser.isActive) {
      throw new ForbiddenException('User not found or inactive');
    }

    // Poner el usuario de BD en el request
    request.dbUser = dbUser;

    // Buscar los permisos del rol del usuario
    const rolePermissions = await this.prisma.rolePermission.findMany({
      where: { role: dbUser.globalRole },
      include: { permission: true },
    });

    const userPermissions = rolePermissions.map(rp => rp.permission.name);

    // Verificar que tenga todos los permisos requeridos
    const hasPermission = requiredPermissions.every(
      permission => userPermissions.includes(permission),
    );

    if (!hasPermission) {
      throw new ForbiddenException('Insufficient permissions');
    }

    return true;
  }
}