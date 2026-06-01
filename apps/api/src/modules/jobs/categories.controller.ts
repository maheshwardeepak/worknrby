import { Controller, Get, Param } from '@nestjs/common'
import { ApiTags, ApiOperation } from '@nestjs/swagger'
import { PrismaService } from '../../database/prisma.service'

@ApiTags('categories')
@Controller('categories')
export class CategoriesController {
  constructor(private prisma: PrismaService) {}

  @Get()
  @ApiOperation({ summary: 'List all job categories' })
  async findAll() {
    const categories = await this.prisma.skillCategory.findMany({
      where: { isActive: true },
      orderBy: { displayOrder: 'asc' },
      select: { id: true, name: true, slug: true },
    })
    return categories
  }

  @Get(':id/skills')
  @ApiOperation({ summary: 'Get skills for a category' })
  async getSkills(@Param('id') categoryId: string) {
    const skills = await this.prisma.skill.findMany({
      where: {
        categoryId,
        isActive: true,
      },
      select: { id: true, name: true, slug: true },
      orderBy: { name: 'asc' },
    })
    return skills
  }
}