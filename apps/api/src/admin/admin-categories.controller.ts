import {
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
} from '@nestjs/common';
import {
  type AdminCategory,
  type AdminCategoryList,
  CategoryUpdate,
  type SessionUser,
} from '@pbm/shared';
import { AuditService } from '../audit/audit.service.js';
import { CurrentUser, Roles } from '../common/decorators.js';
import { ZodPipe } from '../common/zod.pipe.js';
import { PrismaService } from '../prisma/prisma.service.js';

/** Which categories are open, and the lowest price a package in each may have. */
@Roles('ADMIN')
@Controller('admin/categories')
export class AdminCategoriesController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  @Get()
  async list(): Promise<AdminCategoryList> {
    const categories = await this.prisma.category.findMany({
      where: { parentId: null },
      orderBy: [{ vendorType: { code: 'asc' } }, { sortOrder: 'asc' }],
      include: { vendorType: true, children: { orderBy: { sortOrder: 'asc' } } },
    });
    const pick = ({ id, slug, name, isOpen, minPriceCents }: (typeof categories)[number]) => ({
      id,
      slug,
      name,
      isOpen,
      minPriceCents,
    });
    return {
      items: categories.map((category): AdminCategory => ({
        ...pick(category),
        vendorType: category.vendorType.labelPlural,
        bookingMode: category.bookingMode,
        services: category.children.map((child) => pick({ ...category, ...child })),
      })),
    };
  }

  @Patch(':id')
  async update(
    @CurrentUser() user: SessionUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodPipe(CategoryUpdate)) input: CategoryUpdate,
  ): Promise<AdminCategoryList> {
    await this.prisma.$transaction(async (tx) => {
      const before = await tx.category.findUnique({ where: { id } });
      if (!before) throw new NotFoundException('No such category');
      const after = await tx.category.update({ where: { id }, data: input });
      await this.audit.record(
        {
          actorId: user.id,
          action: 'category.update',
          entityType: 'Category',
          entityId: id,
          details: {
            before: { isOpen: before.isOpen, minPriceCents: before.minPriceCents },
            after: { isOpen: after.isOpen, minPriceCents: after.minPriceCents },
          },
        },
        tx,
      );
    });
    return this.list();
  }
}
