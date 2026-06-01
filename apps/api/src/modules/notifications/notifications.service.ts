import { Injectable } from '@nestjs/common'
import { PrismaService } from '../../database/prisma.service'
import { NotificationType } from '@prisma/client'

@Injectable()
export class NotificationsService {
  constructor(private prisma: PrismaService) {}

  async createNotification(
    userId: string,
    type: NotificationType,
    title: string,
    body: string,
    referenceType?: string,
    referenceId?: string
  ) {
    return this.prisma.notification.create({
      data: {
        userId,
        type,
        title,
        body,
        referenceType,
        referenceId,
      },
    })
  }

  async getUserNotifications(userId: string, page = 1, limit = 20) {
    const skip = (page - 1) * limit
    const [notifications, total] = await Promise.all([
      this.prisma.notification.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.notification.count({ where: { userId } }),
    ])

    return {
      data: notifications,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    }
  }

  async markAsRead(notificationId: string, userId: string) {
    return this.prisma.notification.update({
      where: { id: notificationId, userId },
      data: { read: true, readAt: new Date() },
    })
  }

  async markAllAsRead(userId: string) {
    return this.prisma.notification.updateMany({
      where: { userId, read: false },
      data: { read: true, readAt: new Date() },
    })
  }

  async getUnreadCount(userId: string) {
    return this.prisma.notification.count({
      where: { userId, read: false },
    })
  }

  // Helper methods for specific notification types
  async notifyNewApplication(employerId: string, jobTitle: string, seekerInitial: string, matchScore: number) {
    return this.createNotification(
      employerId,
      NotificationType.new_application,
      'New Application',
      `New application for ${jobTitle}: ${seekerInitial} (${Math.round(matchScore)}% match)`,
      'job',
      undefined
    )
  }

  async notifyApplicationViewed(seekerId: string, jobTitle: string) {
    return this.createNotification(
      seekerId,
      NotificationType.application_viewed,
      'Application Viewed',
      `An employer viewed your application for ${jobTitle}`,
      'application',
      undefined
    )
  }

  async notifyApplicationUnlocked(seekerId: string, jobTitle: string, companyName: string) {
    return this.createNotification(
      seekerId,
      NotificationType.application_unlocked,
      'Employer Interested',
      `${companyName} is interested in your profile for ${jobTitle}! They may call you soon.`,
      'application',
      undefined
    )
  }

  async notifyApplicationHired(seekerId: string, jobTitle: string, companyName: string) {
    return this.createNotification(
      seekerId,
      NotificationType.application_hired,
      'Congratulations!',
      `${companyName} has marked you as hired for ${jobTitle}!`,
      'application',
      undefined
    )
  }

  async notifyJobExpiring(employerId: string, jobTitle: string, daysRemaining: number) {
    return this.createNotification(
      employerId,
      NotificationType.job_expiring,
      'Job Expiring Soon',
      `Your job '${jobTitle}' expires in ${daysRemaining} days.`,
      'job',
      undefined
    )
  }

  async notifyJobPaused(employerId: string, jobTitle: string, reason: string) {
    return this.createNotification(
      employerId,
      NotificationType.job_paused,
      'Job Paused',
      `Your job '${jobTitle}' has been paused. Reason: ${reason}`,
      'job',
      undefined
    )
  }

  async notifyCreditExpiring(employerId: string, creditsRemaining: number, expiryDate: Date) {
    return this.createNotification(
      employerId,
      NotificationType.credit_expiring,
      'Credits Expiring',
      `${creditsRemaining} credits expire on ${expiryDate.toLocaleDateString()}. Use them before they're gone.`,
      'credit',
      undefined
    )
  }

  async notifyFreeQuotaReset(employerId: string) {
    return this.createNotification(
      employerId,
      NotificationType.free_quota_reset,
      'Free Quota Refreshed',
      'Your free quota has been refreshed! 10 free contacts this month.',
      'credit',
      undefined
    )
  }
}