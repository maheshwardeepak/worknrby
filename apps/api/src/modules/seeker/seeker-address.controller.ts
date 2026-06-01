import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Request,
  UseGuards,
} from '@nestjs/common'
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger'
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard'
import { CreateSeekerAddressDto, UpdateSeekerAddressDto } from './seeker-address.dto'
import { SeekerAddressService } from './seeker-address.service'

@ApiTags('seeker')
@Controller('seeker/addresses')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class SeekerAddressController {
  constructor(private readonly addressService: SeekerAddressService) {}

  @Get()
  @ApiOperation({ summary: 'List saved job search addresses' })
  list(@Request() req) {
    return this.addressService.listForUser(req.user.userId)
  }

  @Post()
  @ApiOperation({ summary: 'Add a job search address' })
  create(@Request() req, @Body() dto: CreateSeekerAddressDto) {
    return this.addressService.create(req.user.userId, dto)
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update a saved address' })
  update(@Request() req, @Param('id') id: string, @Body() dto: UpdateSeekerAddressDto) {
    return this.addressService.update(req.user.userId, id, dto)
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a saved address' })
  remove(@Request() req, @Param('id') id: string) {
    return this.addressService.remove(req.user.userId, id)
  }

  @Post(':id/set-primary')
  @ApiOperation({ summary: 'Set address as primary job search location' })
  setPrimary(@Request() req, @Param('id') id: string) {
    return this.addressService.setPrimary(req.user.userId, id)
  }
}
