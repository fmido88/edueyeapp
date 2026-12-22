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

/**
 * Protects the screen from being captured while at least one token is held.
 *
 * Android: screenshots and recordings are blocked by the system.
 * iOS: captures cannot be blocked. The app is covered while the screen is being recorded or mirrored, and a
 * "moodleapp:screencapture" event with detail { captured: boolean } is dispatched on document when that changes.
 */
export class ScreenSecurity {

    /**
     * Protect the screen until the token is released. Using the same token more than once has no additional effect.
     *
     * @param token Identifier of the holder.
     */
    async enable(token: string): Promise<void> {
        await this.exec('enable', [token]);
    }

    /**
     * Release a token. The screen stays protected while other tokens are held.
     *
     * @param token Identifier of the holder.
     */
    async disable(token: string): Promise<void> {
        await this.exec('disable', [token]);
    }

    /**
     * Release all the tokens.
     */
    async reset(): Promise<void> {
        await this.exec('reset');
    }

    /**
     * Check whether the screen is being recorded or mirrored. Always false in Android.
     *
     * @returns Whether the screen is being captured.
     */
    async isCaptured(): Promise<boolean> {
        return !!(await this.exec('isCaptured'));
    }

    /**
     * Call the native implementation.
     *
     * @param action Action name.
     * @param args Action arguments.
     * @returns Native result.
     */
    protected exec(action: string, args: unknown[] = []): Promise<unknown> {
        return new Promise((resolve, reject) => {
            cordova.exec(resolve, reject, 'ScreenSecurity', action, args);
        });
    }

}
