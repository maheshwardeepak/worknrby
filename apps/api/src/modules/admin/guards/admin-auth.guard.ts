import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common'
import { AdminAuthService } from '../admin-auth.service'

@Injectable()
export class AdminAuthGuard implements CanActivate {
  constructor(private readonly adminAuthService: AdminAuthService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest()
    const [type, token] = request.headers.authorization?.split(' ') ?? []
    if (type !== 'Bearer' || !token) {
      throw new UnauthorizedException('Admin authentication required')
    }

    const payload = this.adminAuthService.verifyAdminToken(token)
    request.admin = {
      id: payload.sub,
      username: payload.username,
      role: payload.role,
    }
    return true
  }
}

