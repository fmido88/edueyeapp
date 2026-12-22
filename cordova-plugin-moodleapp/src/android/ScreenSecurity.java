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

import android.app.Activity;
import android.util.Log;
import android.view.WindowManager;

import org.apache.cordova.CallbackContext;
import org.apache.cordova.CordovaPlugin;
import org.apache.cordova.PluginResult;
import org.json.JSONArray;

import java.util.HashSet;
import java.util.Set;

/**
 * Blocks screenshots and screen recording while at least one token is held.
 */
public class ScreenSecurity extends CordovaPlugin {

    private static final String TAG = "ScreenSecurity";

    // Only accessed from the UI thread.
    private final Set<String> tokens = new HashSet<>();

    @Override
    public boolean execute(String action, JSONArray args, CallbackContext callbackContext) {
        final String token = args.optString(0, "");

        switch (action) {
            case "enable":
                if (token.isEmpty()) {
                    callbackContext.error("A token is required");

                    return true;
                }

                this.update(() -> this.tokens.add(token), callbackContext);

                return true;
            case "disable":
                this.update(() -> this.tokens.remove(token), callbackContext);

                return true;
            case "reset":
                this.update(this.tokens::clear, callbackContext);

                return true;
            case "isCaptured":
                // Captures are blocked by the system, so there is nothing to detect.
                callbackContext.sendPluginResult(new PluginResult(PluginResult.Status.OK, false));

                return true;
        }

        return false;
    }

    /**
     * The web view was reloaded, so the pages holding tokens no longer exist.
     */
    @Override
    public void onReset() {
        this.update(this.tokens::clear, null);
    }

    /**
     * Change the tokens and apply the result to the window.
     *
     * @param change Change to apply to the tokens.
     * @param callbackContext Callback to notify when the window has been updated, if any.
     */
    private void update(Runnable change, CallbackContext callbackContext) {
        final Activity activity = this.cordova.getActivity();

        activity.runOnUiThread(() -> {
            try {
                change.run();

                if (this.tokens.isEmpty()) {
                    activity.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
                } else {
                    activity.getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
                }

                if (callbackContext != null) {
                    callbackContext.success();
                }
            } catch (Exception exception) {
                Log.e(TAG, "Failed updating screen security", exception);

                if (callbackContext != null) {
                    callbackContext.error(exception.getMessage());
                }
            }
        });
    }

}
