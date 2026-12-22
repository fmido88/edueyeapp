#import <Foundation/Foundation.h>
#import <Cordova/CDVPlugin.h>

@interface ScreenSecurity : CDVPlugin {}

- (void)enable:(CDVInvokedUrlCommand*)command;
- (void)disable:(CDVInvokedUrlCommand*)command;
- (void)reset:(CDVInvokedUrlCommand*)command;
- (void)isCaptured:(CDVInvokedUrlCommand*)command;

@end
