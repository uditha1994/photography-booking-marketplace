import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import {
  type DateCheck,
  IsoDate,
  ListingQuery,
  type ListingPage,
  type ParsedListingQuery,
  type PublicPackageDetail,
  type PublicVendor,
  type SitemapVendors,
} from '@pbm/shared';
import { Public } from '../common/decorators.js';
import { ZodPipe } from '../common/zod.pipe.js';
import { MarketplaceService } from './marketplace.service.js';

/** The public marketplace. Open to signed-out visitors, and never shows contact details. */
@Public()
@Controller('marketplace')
export class MarketplaceController {
  constructor(private readonly marketplace: MarketplaceService) {}

  @Get('categories/:slug/vendors')
  list(
    @Param('slug') slug: string,
    @Query(new ZodPipe(ListingQuery)) query: ParsedListingQuery,
  ): Promise<ListingPage> {
    return this.marketplace.listCategory(slug, query);
  }

  @Get('sitemap')
  sitemap(): Promise<SitemapVendors> {
    return this.marketplace.sitemap();
  }

  @Get('vendors/:slug')
  vendor(@Param('slug') slug: string): Promise<PublicVendor> {
    return this.marketplace.getVendor(slug);
  }

  @Get('vendors/:slug/packages/:id')
  package(
    @Param('slug') slug: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<PublicPackageDetail> {
    return this.marketplace.getPackage(slug, id);
  }

  @Get('vendors/:slug/dates/:date')
  date(
    @Param('slug') slug: string,
    @Param('date', new ZodPipe(IsoDate)) date: string,
  ): Promise<DateCheck> {
    return this.marketplace.checkDate(slug, date);
  }
}
