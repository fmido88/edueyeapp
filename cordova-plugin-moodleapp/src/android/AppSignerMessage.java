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

package com.moodle.moodlemobile;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Decides which strings the app may sign, so the key can't be used to sign anything else.
 *
 * This class doesn't use Android APIs, so it can be tested on a computer.
 */
final class AppSignerMessage {

    // Format: wwwroot|userid|cmid|challenge|expiry.
    private static final Pattern FORMAT = Pattern.compile(
            "(https://[^|\\s]+)\\|([1-9][0-9]{0,18})\\|[1-9][0-9]{0,18}\\|[A-Za-z0-9_-]{16,128}\\|[1-9][0-9]{0,11}");

    private AppSignerMessage() {
    }

    /**
     * Check a string before signing it.
     *
     * @param message String to sign.
     * @param siteUrl Site the user is logged in to, null if none.
     * @param userId User logged in, null if none.
     * @param allowedSites Sites the app was built for.
     * @return Whether it has the expected format and names the current site and user.
     */
    static boolean isAllowed(String message, String siteUrl, String userId, String[] allowedSites) {
        final Matcher matcher = FORMAT.matcher(message);

        if (!matcher.matches() || siteUrl == null || userId == null) {
            return false;
        }

        final String wwwroot = matcher.group(1);

        if (wwwroot.endsWith("/") || !wwwroot.equals(trimSlashes(siteUrl)) || !matcher.group(2).equals(userId)) {
            return false;
        }

        for (String site : allowedSites) {
            if (wwwroot.equals(trimSlashes(site))) {
                return true;
            }
        }

        return false;
    }

    /**
     * Remove the slashes at the end of a URL.
     *
     * @param url URL.
     * @return URL without trailing slashes.
     */
    private static String trimSlashes(String url) {
        return url.replaceAll("/+$", "");
    }

}
