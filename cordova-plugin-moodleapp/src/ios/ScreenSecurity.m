#import <UIKit/UIKit.h>
#import <Cordova/CDVPlugin.h>
#import <Cordova/CDVPluginResult.h>
#import "ScreenSecurity.h"

// iOS has no public API to block captures. While a token is held and the screen is being recorded or mirrored,
// the app is covered. Screenshots cannot be prevented.
@interface ScreenSecurity ()

@property (nonatomic, strong) NSMutableSet<NSString*>* tokens;
@property (nonatomic, strong) UIView* cover;

@end

@implementation ScreenSecurity

- (void)pluginInitialize {
    self.tokens = [NSMutableSet new];

    [[NSNotificationCenter defaultCenter] addObserver:self
                                             selector:@selector(capturedDidChange:)
                                                 name:UIScreenCapturedDidChangeNotification
                                               object:nil];
}

- (void)dealloc {
    [[NSNotificationCenter defaultCenter] removeObserver:self];
}

- (void)onReset {
    // The web view was reloaded, so the pages holding tokens no longer exist.
    dispatch_async(dispatch_get_main_queue(), ^{
        [self.tokens removeAllObjects];
        [self updateCover];
    });
}

- (void)enable:(CDVInvokedUrlCommand*)command {
    NSString* token = [command argumentAtIndex:0 withDefault:@"" andClass:[NSString class]];

    if ([token length] == 0) {
        CDVPluginResult* result = [CDVPluginResult resultWithStatus:CDVCommandStatus_ERROR messageAsString:@"A token is required"];
        [self.commandDelegate sendPluginResult:result callbackId:command.callbackId];

        return;
    }

    [self updateTokens:^{ [self.tokens addObject:token]; } command:command];
}

- (void)disable:(CDVInvokedUrlCommand*)command {
    NSString* token = [command argumentAtIndex:0 withDefault:@"" andClass:[NSString class]];

    [self updateTokens:^{ [self.tokens removeObject:token]; } command:command];
}

- (void)reset:(CDVInvokedUrlCommand*)command {
    [self updateTokens:^{ [self.tokens removeAllObjects]; } command:command];
}

- (void)isCaptured:(CDVInvokedUrlCommand*)command {
    dispatch_async(dispatch_get_main_queue(), ^{
        CDVPluginResult* result = [CDVPluginResult resultWithStatus:CDVCommandStatus_OK messageAsBool:[self captured]];
        [self.commandDelegate sendPluginResult:result callbackId:command.callbackId];
    });
}

- (void)updateTokens:(void (^)(void))change command:(CDVInvokedUrlCommand*)command {
    dispatch_async(dispatch_get_main_queue(), ^{
        change();
        [self updateCover];

        CDVPluginResult* result = [CDVPluginResult resultWithStatus:CDVCommandStatus_OK];
        [self.commandDelegate sendPluginResult:result callbackId:command.callbackId];
    });
}

- (BOOL)captured {
    return [UIScreen mainScreen].isCaptured;
}

- (void)capturedDidChange:(NSNotification*)notification {
    dispatch_async(dispatch_get_main_queue(), ^{
        [self updateCover];

        NSString* js = [NSString stringWithFormat:
            @"document.dispatchEvent(new CustomEvent('moodleapp:screencapture', { detail: { captured: %@ } }));",
            [self captured] ? @"true" : @"false"];
        [self.commandDelegate evalJs:js];
    });
}

- (void)updateCover {
    if ([self.tokens count] == 0 || ![self captured]) {
        [self.cover removeFromSuperview];
        self.cover = nil;

        return;
    }

    if (self.cover != nil) {
        return;
    }

    UIView* container = self.viewController.view;
    self.cover = [[UIView alloc] initWithFrame:container.bounds];
    self.cover.backgroundColor = [UIColor blackColor];
    self.cover.autoresizingMask = UIViewAutoresizingFlexibleWidth | UIViewAutoresizingFlexibleHeight;
    [container addSubview:self.cover];
}

@end
