import { Module } from '@nestjs/common';
import { AdminCategoriesController } from './admin-categories.controller.js';
import { AdminController } from './admin.controller.js';

@Module({ controllers: [AdminController, AdminCategoriesController] })
export class AdminModule {}
