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

import android.util.Base64;
import android.util.Log;

import org.apache.cordova.CallbackContext;
import org.apache.cordova.CordovaPlugin;
import org.json.JSONArray;
import org.json.JSONObject;

import java.nio.charset.StandardCharsets;
import java.security.KeyFactory;
import java.security.PrivateKey;
import java.security.Signature;
import java.security.spec.PKCS8EncodedKeySpec;

/**
 * Signs the challenges of the sites, to prove that a request comes from this app.
 *
 * The key is added when the app is built (see appsigner.gradle), it isn't in the source code.
 */
public class AppSigner extends CordovaPlugin {

    private static final String TAG = "AppSigner";

    // Site and user logged in, set by the app.
    private volatile String siteUrl;
    private volatile String userId;

    @Override
    public boolean execute(String action, JSONArray args, CallbackContext callbackContext) {
        switch (action) {
            case "setSession":
                this.siteUrl = args.isNull(0) ? null : args.optString(0);
                this.userId = args.isNull(1) ? null : args.optString(1);
                callbackContext.success();

                return true;
            case "sign":
                this.sign(args.optString(0, ""), callbackContext);

                return true;
        }

        return false;
    }

    /**
     * The web view was reloaded.
     */
    @Override
    public void onReset() {
        this.siteUrl = null;
        this.userId = null;
    }

    /**
     * Sign a string.
     *
     * @param message String to sign.
     * @param callbackContext Callback receiving the key ID and the signature.
     */
    private void sign(String message, CallbackContext callbackContext) {
        if (AppSignerKey.KEY_ID.isEmpty()) {
            callbackContext.error("This app was built without a signing key");

            return;
        }

        if (!AppSignerMessage.isAllowed(message, this.siteUrl, this.userId, AppSignerKey.SITES)) {
            callbackContext.error("This text cannot be signed");

            return;
        }

        this.cordova.getThreadPool().execute(() -> {
            try {
                final byte[] encoded = new byte[AppSignerKey.FIRST.length];

                for (int i = 0; i < encoded.length; i++) {
                    encoded[i] = (byte) (AppSignerKey.FIRST[i] ^ AppSignerKey.SECOND[i]);
                }

                final PrivateKey key = KeyFactory.getInstance("EC").generatePrivate(new PKCS8EncodedKeySpec(encoded));
                final Signature signature = Signature.getInstance("SHA256withECDSA");
                signature.initSign(key);
                signature.update(message.getBytes(StandardCharsets.UTF_8));

                final JSONObject result = new JSONObject();
                result.put("keyid", AppSignerKey.KEY_ID);
                result.put("signature", Base64.encodeToString(signature.sign(), Base64.NO_WRAP));

                callbackContext.success(result);
            } catch (Exception exception) {
                Log.e(TAG, "Failed signing", exception);
                callbackContext.error("Failed signing");
            }
        });
    }

}
