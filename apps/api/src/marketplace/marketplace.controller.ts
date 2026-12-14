import { BadRequestException, Controller, Delete, Get, Param, ParseUUIDPipe, Put, Query, Req, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { OriginGuard, SessionGuard, type AuthRequest } from '../auth/auth.guards';
import { LoanQuery, PageQuery } from './marketplace.dto';
import { MarketplaceService } from './marketplace.service';
@ApiTags('Marketplace')
@Controller({ path: 'marketplace', version: '1' })
export class MarketplaceController {
  constructor(private readonly service: MarketplaceService) {}
  @Get('categories') categories() { return this.service.categories(); }
  @Get('lenders') lenders() { return this.service.lenders(); }
  @Get('products') products(@Query() query: LoanQuery) { return this.service.list(query); }
  @Get('products/:slug') product(@Param('slug') slug: string) {
    if (!/^[a-z0-9-]{1,120}$/.test(slug)) throw new BadRequestException();
    return this.service.detail(slug);
  }
}
@ApiTags('Saved loans')
@Controller({ path: 'saved-loans', version: '1' })
@UseGuards(OriginGuard, SessionGuard)
export class SavedLoansController {
  constructor(private readonly service: MarketplaceService) {}
  @Get() list(@Req() req: AuthRequest, @Query() query: PageQuery) { return this.service.saved(req.principal.userId, query); }
  @Get(':id') status(@Req() req: AuthRequest, @Param('id', new ParseUUIDPipe()) id: string) { return this.service.isSaved(req.principal.userId, id); }
  @Put(':id') save(@Req() req: AuthRequest, @Param('id', new ParseUUIDPipe()) id: string) { return this.service.save(req.principal.userId, id); }
  @Delete(':id') remove(@Req() req: AuthRequest, @Param('id', new ParseUUIDPipe()) id: string) { return this.service.remove(req.principal.userId, id); }
}
