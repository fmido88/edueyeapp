// (C) Copyright 2015 Moodle Pty Ltd.
//
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//     http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.

import { NgModule, provideAppInitializer } from '@angular/core';
import { Routes } from '@angular/router';

import { CoreSettingsDelegate } from '@features/settings/services/settings-delegate';
import { CoreSitePreferencesRoutingModule } from '@features/settings/settings-site-routing.module';
import { ADDON_LUMORA_APPEARANCE_PAGE_NAME } from './constants';
import { AddonLumoraSettingsHandler } from './services/handlers/settings';
import { AddonLumora } from './services/lumora';

const preferencesRoutes: Routes = [
    {
        path: ADDON_LUMORA_APPEARANCE_PAGE_NAME,
        loadComponent: () => import('@addons/lumora/pages/appearance/appearance'),
    },
];

@NgModule({
    imports: [
        CoreSitePreferencesRoutingModule.forChild(preferencesRoutes),
    ],
    providers: [
        provideAppInitializer(() => {
            CoreSettingsDelegate.registerHandler(AddonLumoraSettingsHandler.instance);

            AddonLumora.initialize();
        }),
    ],
})
export class AddonLumoraModule {}
