import { Global, Module } from '@nestjs/common';
import { ActorService } from './actor.service';
import { PolicyService } from './policy.service';
import { ScopeService } from './scope.service';

@Global()
@Module({ providers: [ActorService, PolicyService, ScopeService], exports: [ActorService, PolicyService, ScopeService] })
export class PolicyModule {}
