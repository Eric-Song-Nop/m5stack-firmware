idf_component_register(
    SRCS "main.c" "services.c" "sound.c"
    INCLUDE_DIRS "."
    REQUIRES m5_pocket_app m5_bsp_tab5
    PRIV_REQUIRES
        esp_driver_dma
        esp_driver_gpio
        esp_lcd
        esp_mm
        esp_timer
        fatfs
        heap
        log
        vfs
    EMBED_FILES
        "../audio/startup_sfx.mp3"
        "../audio/shutdown_sfx.mp3"
        "../audio/canon_in_d.mp3"
)

m5_strict_warnings(${COMPONENT_LIB})

# -DM5_SHOWCASE=pocketjs or =threert embeds a display layout, apps/showcase-tab5
# (JS mode only), in place of the factory demo.
set(host_config "../../../apps/tab5-factory/pocket.host.config.ts")
if(M5_SHOWCASE STREQUAL "pocketjs")
    set(host_config "../../../apps/showcase-tab5/pocket.host.config.ts")
elseif(M5_SHOWCASE STREQUAL "threert")
    set(host_config "../../../apps/showcase-tab5/threert.host.config.ts")
elseif(M5_SHOWCASE)
    message(FATAL_ERROR "M5_SHOWCASE is pocketjs or threert, not ${M5_SHOWCASE}")
endif()

# The application and its host config live in apps/tab5-factory; the host
# contract is this program's pocket.host.json.
m5_pocket_app(
    TARGET ${COMPONENT_LIB}
    NAME tab5
    HOST_CONFIG "${host_config}"
    AOT_CRATE "../aot")
