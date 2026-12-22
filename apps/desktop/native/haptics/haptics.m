// Taps the trackpad under the user's finger, as system controls do when they
// snap into place. Trackpads without haptics, and people who turned feedback
// off in System Settings, feel nothing.
//
// Node-API is declared by hand, as in ../sidebar-glass/sidebar_glass.m.

#import <AppKit/AppKit.h>
#include <dlfcn.h>
#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>

typedef struct napi_env__ *napi_env;
typedef struct napi_value__ *napi_value;
typedef struct napi_callback_info__ *napi_callback_info;
typedef int napi_status;
typedef napi_value (*napi_callback)(napi_env env, napi_callback_info info);

extern napi_status napi_get_cb_info(napi_env env, napi_callback_info info,
                                    size_t *argc, napi_value *argv,
                                    napi_value *this_arg, void **data);
extern napi_status napi_get_value_bool(napi_env env, napi_value value,
                                       bool *result);
extern napi_status napi_create_function(napi_env env, const char *name,
                                        size_t length, napi_callback callback,
                                        void *data, napi_value *result);
extern napi_status napi_set_named_property(napi_env env, napi_value object,
                                           const char *name, napi_value value);

// The trackpad's own taps, by the window server's numbers: those of a firm
// click's release and of a light click's press, the heaviest there is.
static const int32_t kOptionTap = 3;
static const int32_t kLevelTap = 6;

typedef int32_t (*MainConnection)(void);
typedef void (*ActuateDevice)(int32_t connection, uint64_t device, int32_t tap,
                              uint32_t flags);

// "Force Click and haptic feedback" in System Settings.
static BOOL IsFeedbackOn(void) {
  Boolean exists = false;
  Boolean isOn = CFPreferencesGetAppBooleanValue(
      CFSTR("ActuateDetents"), CFSTR("com.apple.AppleMultitouchTrackpad"),
      &exists);
  return !exists || isOn;
}

// AppKit plays each of NSHapticFeedbackManager's patterns as the same tap, a
// faint one that is hard to feel while the finger moves. This asks the window
// server as AppKit does (device 0 is the trackpad under the finger), but for a
// heavier one. The function is private, so it is looked up. Where it is
// missing, or feedback is turned off, the request is left to AppKit.
static void Tap(int32_t tap) {
  static MainConnection mainConnection;
  static ActuateDevice actuateDevice;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    void *skyLight = dlopen("/System/Library/PrivateFrameworks/"
                            "SkyLight.framework/SkyLight",
                            RTLD_LAZY);
    if (!skyLight) return;
    mainConnection = (MainConnection)dlsym(skyLight, "SLSMainConnectionID");
    actuateDevice =
        (ActuateDevice)dlsym(skyLight, "SLSActuateDeviceWithPattern");
  });
  if (mainConnection && actuateDevice && IsFeedbackOn()) {
    actuateDevice(mainConnection(), 0, tap, 0);
    return;
  }
  [NSHapticFeedbackManager.defaultPerformer
      performFeedbackPattern:NSHapticFeedbackPatternGeneric
             performanceTime:NSHapticFeedbackPerformanceTimeNow];
}

// perform(levelChange): the tap of reaching another level, or the lighter one
// of passing an option. On the main thread, like all of AppKit.
static napi_value Perform(napi_env env, napi_callback_info info) {
  size_t argc = 1;
  napi_value argv[1] = {NULL};
  bool levelChange = false;
  if (napi_get_cb_info(env, info, &argc, argv, NULL, NULL) != 0 || argc < 1 ||
      napi_get_value_bool(env, argv[0], &levelChange) != 0)
    return NULL;
  Tap(levelChange ? kLevelTap : kOptionTap);
  return NULL;
}

__attribute__((visibility("default"))) int32_t
node_api_module_get_api_version_v1(void) {
  return 8;
}

__attribute__((visibility("default"))) napi_value
napi_register_module_v1(napi_env env, napi_value exports) {
  napi_value function = NULL;
  if (napi_create_function(env, "perform", (size_t)-1, Perform, NULL,
                           &function) == 0)
    napi_set_named_property(env, exports, "perform", function);
  return exports;
}
