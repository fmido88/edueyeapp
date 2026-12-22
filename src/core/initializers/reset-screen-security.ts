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

import { CoreNative } from '@features/native/services/native';
import { CorePlatform } from '@services/platform';
import { CoreEvents } from '@static/events';
import { CorePromiseUtils } from '@static/promise-utils';

/**
 * Release the screen capture protection when leaving a site, in case a page didn't release it.
 */
export default function(): void {
    CoreEvents.on(CoreEvents.LOGOUT, async () => {
        if (!CorePlatform.isMobile()) {
            return;
        }

        await CorePromiseUtils.ignoreErrors(CoreNative.plugin('screenSecurity')?.reset());
    });
}
