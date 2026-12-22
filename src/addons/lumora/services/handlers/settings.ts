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

import { Injectable } from '@angular/core';

import { CoreSettingsHandler, CoreSettingsHandlerData } from '@features/settings/services/settings-delegate';
import { makeSingleton } from '@singletons';
import { ADDON_LUMORA_APPEARANCE_PAGE_NAME } from '../../constants';
import { AddonLumora } from '../lumora';

/**
 * Handler to show the appearance page in the preferences of the site.
 */
@Injectable({ providedIn: 'root' })
export class AddonLumoraSettingsHandlerService implements CoreSettingsHandler {

    name = 'AddonLumora';
    priority = 600;

    /**
     * @inheritdoc
     */
    async isEnabled(): Promise<boolean> {
        if (!await AddonLumora.isAvailable()) {
            return false;
        }

        const { active, mode, lite } = await AddonLumora.getAppearance();

        return active && (mode.canchange || lite.canchange);
    }

    /**
     * @inheritdoc
     */
    getDisplayData(): CoreSettingsHandlerData {
        return {
            icon: 'fas-palette',
            title: 'addon.lumora.appearance',
            page: ADDON_LUMORA_APPEARANCE_PAGE_NAME,
            class: 'addon-lumora-settings-handler',
        };
    }

}

export const AddonLumoraSettingsHandler = makeSingleton(AddonLumoraSettingsHandlerService);
