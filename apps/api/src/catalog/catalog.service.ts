import { Injectable, NotFoundException } from '@nestjs/common';
import type { CategoryList, DistrictList } from '@pbm/shared';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class CatalogService {
  constructor(private readonly prisma: PrismaService) {}

  /** Open categories of one vendor type, each with its open services. */
  async listOpenCategories(vendorTypeCode: string): Promise<CategoryList> {
    const vendorType = await this.prisma.vendorType.findFirst({
      where: { code: vendorTypeCode, isOpen: true },
      include: {
        categories: {
          where: { parentId: null, isOpen: true },
          orderBy: { sortOrder: 'asc' },
          include: {
            children: { where: { isOpen: true }, orderBy: { sortOrder: 'asc' } },
          },
        },
      },
    });
    if (!vendorType) throw new NotFoundException('No such vendor type');

    return {
      vendorType: {
        code: vendorType.code,
        labelSingular: vendorType.labelSingular,
        labelPlural: vendorType.labelPlural,
      },
      items: vendorType.categories.map(({ slug, name, bookingMode, children }) => ({
        slug,
        name,
        bookingMode,
        services: children.map((child) => ({ slug: child.slug, name: child.name })),
      })),
    };
  }

  async listDistricts(): Promise<DistrictList> {
    const items = await this.prisma.district.findMany({
      select: { code: true, name: true, province: true },
      orderBy: { name: 'asc' },
    });
    return { items };
  }
}
