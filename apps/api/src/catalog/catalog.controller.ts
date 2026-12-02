import { Controller, Get, Param } from '@nestjs/common';
import type { CategoryList, DistrictList } from '@pbm/shared';
import { Public } from '../common/decorators.js';
import { CatalogService } from './catalog.service.js';

@Public()
@Controller()
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @Get('vendor-types/:code/categories')
  categories(@Param('code') code: string): Promise<CategoryList> {
    return this.catalog.listOpenCategories(code);
  }

  @Get('districts')
  districts(): Promise<DistrictList> {
    return this.catalog.listDistricts();
  }
}
