import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class TenantGuard implements CanActivate {
  constructor(private prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user || !user.orgId) {
      throw new ForbiddenException('No organization found in token');
    }

    const tenant = await this.prisma.tenant.findUnique({
      where: { auth0OrgId: user.orgId },
    });

    if (!tenant || !tenant.isActive) {
      throw new ForbiddenException('Organization not found or inactive');
    }

    // Poner el tenant en el request para que esté disponible en todo el código
    request.tenant = tenant;

    return true;
  }
}