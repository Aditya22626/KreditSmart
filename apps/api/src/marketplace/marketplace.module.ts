import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { AuthModule } from '../auth/auth.module';
import { CacheModule } from '../cache/cache.module';
import { MarketplaceController, SavedLoansController } from './marketplace.controller';
import { MarketplaceService } from './marketplace.service';
@Module({ imports: [DatabaseModule, AuthModule, CacheModule], controllers: [MarketplaceController, SavedLoansController], providers: [MarketplaceService] })
export class MarketplaceModule {}
