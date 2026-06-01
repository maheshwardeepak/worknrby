import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import { ADMIN_ROLES_KEY } from '../decorators/admin-role.decorator'

@Injectable()
export class AdminRoleGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<string[]>(ADMIN_ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ])

    if (!requiredRoles || requiredRoles.length === 0) return true

    const request = context.switchToHttp().getRequest()
    const adminRole: string | undefined = request.admin?.role
    if (!adminRole || !requiredRoles.includes(adminRole)) {
      throw new ForbiddenException('Admin role is not allowed for this action')
    }
    return true
  }
}

