/* OXIDE mode: precompiled OXBC v4 bytecode runs in quickjs-oxide-core
 * (no_std, Perceus RC, zero-copy Flash __pak, zero JS compiler on device). */
#include "app_internal.h"
#include "profile.h"
#include "esp_log.h"
#include "esp_timer.h"
#include "pocket/guest_oxide.h"
#include "pocket/package_source.h"
#include "pocket/textures.h"
#include <inttypes.h>
#include <stdlib.h>
#include <string.h>

static const char *TAG = "m5_pocket_oxide";

typedef struct {
  pocket_runtime *runtime;
  pocket_oxide_guest *guest;
  pocket_memory_package package;
  double array_scratch[CONFIG_M5_POCKET_BRIDGE_ARRAY_MAX];
  struct {
    char *name;
    int32_t handle;
  } bindings[M5_POCKET_APP_TEXTURES_MAX];
  int next_texture_cursor;
  int64_t last_stats_log_us;
} oxide_backend;

static uint64_t monotonic_ns(void) {
  return (uint64_t)esp_timer_get_time() * 1000ULL;
}

static bool fill_bridge_value(oxide_backend *ox, const m5_pocket_value *src,
                              pocket_oxide_bridge_value *dst) {
  dst->name = (const uint8_t *)src->name;
  dst->name_len = src->name_length;
  dst->number = src->number;
  dst->text = (const uint8_t *)src->text;
  dst->text_len = src->text_length;
  dst->array = NULL;
  dst->array_len = 0;
  if (src->kind == M5_POCKET_VALUE_TEXT) {
    dst->kind = 1;
  } else if (src->kind == M5_POCKET_VALUE_ARRAY) {
    dst->kind = 2;
    size_t n = src->array_length;
    if (n > CONFIG_M5_POCKET_BRIDGE_ARRAY_MAX)
      n = CONFIG_M5_POCKET_BRIDGE_ARRAY_MAX;
    for (size_t i = 0; i < n; i++)
      ox->array_scratch[i] = (double)src->array[i];
    dst->array = ox->array_scratch;
    dst->array_len = n;
  } else {
    dst->kind = 0;
  }
  return true;
}

static bool cb_next_value(void *ctx, pocket_oxide_bridge_value *out) {
  oxide_backend *ox = ctx;
  m5_pocket_value v = {.struct_size = sizeof(v)};
  if (!m5_pocket_bridge_next_value(&v))
    return false;
  return fill_bridge_value(ox, &v, out);
}

static bool cb_next_event(void *ctx, pocket_oxide_bridge_value *out) {
  oxide_backend *ox = ctx;
  m5_pocket_value v = {.struct_size = sizeof(v)};
  if (!m5_pocket_bridge_next_event(&v))
    return false;
  return fill_bridge_value(ox, &v, out);
}

static bool cb_dispatch_request(void *ctx, const uint8_t *text, size_t len) {
  (void)ctx;
  return m5_pocket_bridge_dispatch_request((const char *)text, len) == ESP_OK;
}

static bool cb_next_texture(void *ctx, const uint8_t **name, size_t *name_len,
                            int32_t *handle) {
  oxide_backend *ox = ctx;
  while (ox->next_texture_cursor < M5_POCKET_APP_TEXTURES_MAX) {
    int i = ox->next_texture_cursor++;
    if (!ox->bindings[i].name)
      continue;
    *name = (const uint8_t *)ox->bindings[i].name;
    *name_len = strlen(ox->bindings[i].name);
    *handle = ox->bindings[i].handle;
    return true;
  }
  for (int i = 0; i < M5_POCKET_APP_TEXTURES_MAX; i++) {
    free(ox->bindings[i].name);
    ox->bindings[i].name = NULL;
  }
  ox->next_texture_cursor = 0;
  return false;
}

static void log_oxide_stats(oxide_backend *ox, const char *phase) {
  pocket_oxide_stats st;
  if (!pocket_oxide_guest_stats(ox->guest, &st))
    return;
  pocket_oxide_pui_stats pui;
  if (pocket_oxide_guest_pui_stats(ox->guest, &pui) && pui.pui_mounted) {
    ESP_LOGI(TAG,
             "oxide[%s]: heap_res=%u obj_live=%u(%uB) packed_live=%u(%uB) "
             "shapes=%u(%uB) str_live=%u(%uB) val=%u/%u code=%u/%u gc=%" PRIu64
             "(freed=%" PRIu64 "B,live=%uB,ms=%.2f) perceus[drop=%" PRIu64
             " eager_obj=%" PRIu64 " eager_pkd=%" PRIu64 " reuse_obj=%" PRIu64
             "/%" PRIu64 " reuse_spr=%" PRIu64 "/%" PRIu64 " pkd_alloc=%" PRIu64
             " pkd_reuse=%" PRIu64 "/%" PRIu64 " pkd_inf=%" PRIu64
             "] pui[active=%" PRIu64 " idle_skip=%" PRIu64 " manual_gc=%" PRIu64
             " recover=%" PRIu64 " view_err=%" PRIu64 " wake=%" PRId64
             "] boot_ms=%.2f",
             phase, (unsigned)st.heap_reserved, (unsigned)st.objects_live,
             (unsigned)st.objects_used, (unsigned)st.packed_live,
             (unsigned)st.packed_used, (unsigned)st.shapes_live,
             (unsigned)st.shapes_used, (unsigned)st.strings_live,
             (unsigned)st.strings_used, (unsigned)st.values_used_slots,
             (unsigned)st.values_cap_slots, (unsigned)st.code_units,
             (unsigned)st.code_insns, st.gc_collections, st.gc_freed_bytes,
             (unsigned)st.gc_live_bytes, (double)st.gc_time_ns / 1e6,
             st.drop_reg_calls, st.eager_drops_object, st.eager_drops_packed,
             st.reuse_object_hits, st.reuse_object_misses, st.reuse_spread_hits,
             st.reuse_spread_misses, st.packed_allocs, st.reuse_packed_hits,
             st.reuse_packed_misses, st.packed_inflations, pui.active_frames,
             pui.idle_frames_skipped, pui.manual_gc_runs, pui.step_recoveries,
             pui.view_errors, pui.next_wake, (double)st.boot_us / 1e3);
    return;
  }
  ESP_LOGI(
      TAG,
      "oxide[%s]: heap_res=%u obj_live=%u(%uB) packed_live=%u(%uB) "
      "shapes=%u(%uB) str_live=%u(%uB) val=%u/%u code=%u/%u gc=%" PRIu64
      "(freed=%" PRIu64 "B,live=%uB,ms=%.2f) perceus[drop=%" PRIu64
      " eager_obj=%" PRIu64 " eager_pkd=%" PRIu64 " reuse_obj=%" PRIu64
      "/%" PRIu64 " reuse_spr=%" PRIu64 "/%" PRIu64 " pkd_alloc=%" PRIu64
      " pkd_reuse=%" PRIu64 "/%" PRIu64 " pkd_inf=%" PRIu64 "] boot_ms=%.2f",
      phase, (unsigned)st.heap_reserved, (unsigned)st.objects_live,
      (unsigned)st.objects_used, (unsigned)st.packed_live,
      (unsigned)st.packed_used, (unsigned)st.shapes_live,
      (unsigned)st.shapes_used, (unsigned)st.strings_live,
      (unsigned)st.strings_used, (unsigned)st.values_used_slots,
      (unsigned)st.values_cap_slots, (unsigned)st.code_units,
      (unsigned)st.code_insns, st.gc_collections, st.gc_freed_bytes,
      (unsigned)st.gc_live_bytes, (double)st.gc_time_ns / 1e6,
      st.drop_reg_calls, st.eager_drops_object, st.eager_drops_packed,
      st.reuse_object_hits, st.reuse_object_misses, st.reuse_spread_hits,
      st.reuse_spread_misses, st.packed_allocs, st.reuse_packed_hits,
      st.reuse_packed_misses, st.packed_inflations, (double)st.boot_us / 1e3);
}

static esp_err_t check(int32_t status, const char *what) {
  if (status == POCKET_STATUS_OK)
    return ESP_OK;
  ESP_LOGE(TAG, "%s: status %d", what, (int)status);
  return ESP_FAIL;
}

esp_err_t m5_pocket_backend_boot(m5_pocket_app *app) {
  const m5_pocket_app_config *config = &app->config;
  const m5_pocket_app_image *image = config->image;
  if (!image->bundle || !image->bundle_size || !image->facts ||
      !image->profile_hash)
    return ESP_ERR_INVALID_ARG;
  oxide_backend *ox = calloc(1, sizeof(*ox));
  if (!ox)
    return ESP_ERR_NO_MEM;
  app->backend = ox;
  pocket_runtime_config runtime_config = {
      .struct_size = sizeof(runtime_config),
      .host_abi = image->host_abi,
      .tick_hz = image->tick_hz,
      .heap_limit = config->heap_limit,
      .frame_buffer_budget = app->devices.display_bytes,
      .profile = image->facts,
  };
  memcpy(runtime_config.profile_hash, image->profile_hash, 32);
  ox->runtime = pocket_runtime_create(&runtime_config);
  if (!ox->runtime) {
    ESP_LOGE(TAG, "pocket_runtime_create failed");
    return ESP_FAIL;
  }
  const pocket_oxide_config guest_config = {
      .heap_limit =
          config->js_heap_limit ? config->js_heap_limit : 2 * 1024 * 1024,
      .min_heap = 128 * 1024,
      .gc_growth = 0.5,
      .compact_frag_pct = 25,
      .stack_limit = 16384,
      .native_stack_budget =
          config->js_stack_limit ? config->js_stack_limit : 128 * 1024,
      .low_memory = true,
      .monotonic_ns = monotonic_ns,
  };
  ox->guest = pocket_oxide_guest_create(&guest_config);
  if (!ox->guest) {
    ESP_LOGE(TAG, "pocket_oxide_guest_create failed");
    return ESP_ERR_NO_MEM;
  }
  esp_err_t err = check(pocket_runtime_set_oxide_guest(ox->runtime, ox->guest),
                        "set_oxide_guest");
  ox->package = (pocket_memory_package){.data = image->bundle,
                                        .size = image->bundle_size};
  if (err == ESP_OK)
    err = check(pocket_runtime_set_package_source(
                    ox->runtime, pocket_memory_package_vtable(), &ox->package),
                "set_package_source");
  for (size_t i = 0; err == ESP_OK && i < app->devices.input_count; i++)
    err = check(pocket_runtime_add_input_source(ox->runtime,
                                                app->devices.inputs[i],
                                                app->devices.input_contexts[i]),
                "add_input_source");
  pocket_renderer_id renderer = POCKET_RENDERER_SOFTWARE;
  if (err == ESP_OK && app->devices.renderer) {
    renderer = pocket_runtime_add_renderer(ox->runtime, app->devices.renderer,
                                           app->devices.renderer_context);
    if (renderer == POCKET_RENDERER_INVALID)
      err = check(POCKET_STATUS_FAILED, "add_renderer");
  }
  if (err == ESP_OK)
    err = check(pocket_runtime_add_display(ox->runtime, app->devices.display,
                                           app->devices.display_context,
                                           renderer),
                "add_display");
  if (err != ESP_OK)
    return err;
  /* Install the M5 hardware bridge before boot so Protocol v1 typed ports
   * (`ui.__pui_ports`) see real RTC/power/settings during `app.init()`, while
   * legacy `globalThis.m5` is also mounted inside `Guest::initialize`. */
  const pocket_oxide_m5_bridge bridge = {
      .ctx = ox,
      .next_value = cb_next_value,
      .next_event = cb_next_event,
      .dispatch_request = cb_dispatch_request,
      .next_texture = cb_next_texture,
  };
  err = check(pocket_oxide_guest_install_m5(ox->guest, &bridge), "install_m5");
  if (err != ESP_OK)
    return err;
  uint8_t fp[32] = {0};
  if (pocket_oxide_engine_fingerprint(fp)) {
    ESP_LOGI(TAG, "oxide engine fingerprint: %02x%02x%02x%02x%02x%02x%02x%02x",
             fp[0], fp[1], fp[2], fp[3], fp[4], fp[5], fp[6], fp[7]);
  }
  int32_t boot = pocket_runtime_boot(ox->runtime);
  if (boot != POCKET_STATUS_OK) {
    ESP_LOGE(TAG, "boot status %d: %s", (int)boot,
             pocket_oxide_guest_error(ox->guest));
    return ESP_FAIL;
  }
  if (err == ESP_OK && config->js_texture_budget)
    err = check(pocket_runtime_set_texture_budget(ox->runtime,
                                                  config->js_texture_budget),
                "set_texture_budget");
  if (err != ESP_OK)
    return err;
  pocket_runtime_timing timing = {.struct_size = sizeof(timing)};
  if (pocket_runtime_get_timing(ox->runtime, &timing) != POCKET_STATUS_OK)
    return ESP_FAIL;
  app->cadence_hz = timing.cadence_hz;
  ox->last_stats_log_us = esp_timer_get_time();
  log_oxide_stats(ox, "boot");
  return ESP_OK;
}

int32_t m5_pocket_backend_tick(m5_pocket_app *app) {
  oxide_backend *ox = app->backend;
  m5_pocket_profile_stage(M5_POCKET_STAGE_MODEL);
  int32_t status = pocket_runtime_advance(ox->runtime);
  if (status == POCKET_STATUS_OK) {
    m5_pocket_profile_stage(M5_POCKET_STAGE_DRAW);
    status = pocket_runtime_present(ox->runtime);
  }
  if (status != POCKET_STATUS_OK && app->stats.frame_errors == 0)
    ESP_LOGE(TAG, "guest: %s", pocket_oxide_guest_error(ox->guest));
  int64_t now = esp_timer_get_time();
  if (now - ox->last_stats_log_us >= 5000000LL) {
    ox->last_stats_log_us = now;
    log_oxide_stats(ox, "run");
  }
  return status;
}

int32_t m5_pocket_backend_skip(m5_pocket_app *app) {
  oxide_backend *ox = app->backend;
  int32_t status = pocket_runtime_advance(ox->runtime);
  if (status == POCKET_STATUS_OK)
    status = pocket_runtime_skip_presentation(ox->runtime);
  if (status != POCKET_STATUS_OK && app->stats.frame_errors == 0)
    ESP_LOGE(TAG, "guest: %s", pocket_oxide_guest_error(ox->guest));
  return status;
}

pocket_runtime *m5_pocket_backend_runtime(m5_pocket_app *app) {
  oxide_backend *ox = app->backend;
  return ox ? ox->runtime : NULL;
}

void m5_pocket_backend_destroy(m5_pocket_app *app) {
  oxide_backend *ox = app->backend;
  if (!ox)
    return;
  if (ox->runtime)
    pocket_runtime_destroy(ox->runtime);
  if (ox->guest)
    pocket_oxide_guest_destroy(ox->guest);
  for (int i = 0; i < M5_POCKET_APP_TEXTURES_MAX; i++)
    free(ox->bindings[i].name);
  free(ox);
  app->backend = NULL;
}

int32_t m5_pocket_backend_upload_texture(m5_pocket_app *app,
                                         const uint16_t *pixels, uint32_t width,
                                         uint32_t height) {
  oxide_backend *ox = app->backend;
  return pocket_texture_upload(ox->runtime, pixels,
                               (size_t)width * height * sizeof(uint16_t), width,
                               height, 0 /* PSM_5650 */);
}

void m5_pocket_backend_free_texture(m5_pocket_app *app, int32_t handle) {
  oxide_backend *ox = app->backend;
  pocket_texture_free(ox->runtime, handle);
}

esp_err_t m5_pocket_backend_bind_texture(m5_pocket_app *app, const char *name,
                                         int32_t handle) {
  oxide_backend *ox = app->backend;
  int slot = -1;
  for (int i = 0; i < M5_POCKET_APP_TEXTURES_MAX; i++) {
    if (ox->bindings[i].name && strcmp(ox->bindings[i].name, name) == 0) {
      slot = i;
      break;
    }
    if (!ox->bindings[i].name && slot < 0)
      slot = i;
  }
  if (slot < 0)
    return ESP_ERR_NO_MEM;
  if (!ox->bindings[slot].name) {
    ox->bindings[slot].name = strdup(name);
    if (!ox->bindings[slot].name)
      return ESP_ERR_NO_MEM;
  }
  ox->bindings[slot].handle = handle;
  return ESP_OK;
}

esp_err_t m5_pocket_backend_eval_oxbc(m5_pocket_app *app, const uint8_t *bytes,
                                      size_t len) {
  oxide_backend *ox = app->backend;
  if (!ox || !ox->guest)
    return ESP_ERR_INVALID_STATE;
  int32_t st = pocket_oxide_guest_eval_oxbc(ox->guest, bytes, len);
  if (st != POCKET_STATUS_OK) {
    ESP_LOGE(TAG, "eval_oxbc failed (%d): %s", (int)st,
             pocket_oxide_guest_error(ox->guest));
    return ESP_FAIL;
  }
  return ESP_OK;
}
