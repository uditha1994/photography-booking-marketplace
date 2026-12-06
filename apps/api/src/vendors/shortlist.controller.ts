import { Controller, Delete, Get, HttpCode, NotFoundException, Param, Put } from '@nestjs/common';
import { Language, type SessionUser, type Shortlist } from '@pbm/shared';
import { CurrentUser, Roles } from '../common/decorators.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ReviewsService } from '../reviews/reviews.service.js';
import { StorageService } from '../storage/storage.service.js';
import { visiblePackage } from './marketplace.service.js';

/** A client's saved photographers. Only approved vendors appear in it. */
@Roles('CLIENT')
@Controller('shortlist')
export class ShortlistController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly reviews: ReviewsService,
  ) {}

  @Get()
  async list(@CurrentUser() user: SessionUser): Promise<Shortlist> {
    const rows = await this.prisma.shortlistItem.findMany({
      where: { userId: user.id, vendor: { status: 'APPROVED' } },
      orderBy: { createdAt: 'desc' },
      include: {
        vendor: {
          include: {
            baseDistrict: true,
            portfolioItems: { include: { file: true }, orderBy: { sortOrder: 'asc' }, take: 1 },
            packages: { where: visiblePackage, include: { category: true } },
          },
        },
      },
    });
    const trust = await this.reviews.trust(rows.map((row) => row.vendorId));
    return {
      items: rows.map(({ vendor }) => {
        const cover = vendor.portfolioItems[0];
        const attributes = vendor.attributes as Record<string, unknown>;
        return {
          slug: vendor.slug,
          displayName: vendor.displayName,
          baseDistrict: vendor.baseDistrict.name,
          languages: Language.array().catch([]).parse(vendor.languages),
          teamSize: vendor.teamSize,
          femaleLed: vendor.femaleLed,
          droneLicensed: attributes.droneLicensed === true,
          cover: cover ? { url: this.storage.publicUrl(cover.file), altText: cover.altText } : null,
          services: [...new Set(vendor.packages.map((item) => item.category.name))].sort(),
          packageCount: vendor.packages.length,
          rating: trust.get(vendor.id)!.rating,
          completedBookings: trust.get(vendor.id)!.completedBookings,
        };
      }),
    };
  }

  @Put(':slug')
  @HttpCode(204)
  async add(@CurrentUser() user: SessionUser, @Param('slug') slug: string): Promise<void> {
    const vendor = await this.prisma.vendor.findFirst({
      where: { slug, status: 'APPROVED' },
      select: { id: true },
    });
    if (!vendor) throw new NotFoundException('No such photographer');
    await this.prisma.shortlistItem.upsert({
      where: { userId_vendorId: { userId: user.id, vendorId: vendor.id } },
      create: { userId: user.id, vendorId: vendor.id },
      update: {},
    });
  }

  @Delete(':slug')
  @HttpCode(204)
  async remove(@CurrentUser() user: SessionUser, @Param('slug') slug: string): Promise<void> {
    await this.prisma.shortlistItem.deleteMany({ where: { userId: user.id, vendor: { slug } } });
  }
}
