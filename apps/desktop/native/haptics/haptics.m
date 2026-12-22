// Taps the trackpad under the user's finger, as system controls do when they
// snap into place. Trackpads without haptics, and people who turned feedback
// off in System Settings, feel nothing.
//
// Node-API is declared by hand, as in ../sidebar-glass/sidebar_glass.m.

#import <AppKit/AppKit.h>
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

// perform(levelChange): the feedback of reaching another level, or the
// lighter one of passing an option. On the main thread, like all of AppKit.
static napi_value Perform(napi_env env, napi_callback_info info) {
  size_t argc = 1;
  napi_value argv[1] = {NULL};
  bool levelChange = false;
  if (napi_get_cb_info(env, info, &argc, argv, NULL, NULL) != 0 || argc < 1 ||
      napi_get_value_bool(env, argv[0], &levelChange) != 0)
    return NULL;
  [NSHapticFeedbackManager.defaultPerformer
      performFeedbackPattern:levelChange ? NSHapticFeedbackPatternLevelChange
                                         : NSHapticFeedbackPatternAlignment
             performanceTime:NSHapticFeedbackPerformanceTimeNow];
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
