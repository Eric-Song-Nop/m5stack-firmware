cmake_minimum_required(VERSION 3.22)

include($ENV{IDF_PATH}/tools/cmake/project.cmake)
include(${CMAKE_CURRENT_LIST_DIR}/../../platforms/esp-idf/m5_pocket_app/components.cmake)
list(APPEND EXTRA_COMPONENT_DIRS
    "${CMAKE_CURRENT_LIST_DIR}/../../platforms/esp-idf/m5_bsp_tab5")
# AOT and OXIDE modes link no QuickJS, so their managed components differ; they
# keep their own lock file.
if(SDKCONFIG_DEFAULTS MATCHES "sdkconfig\\.(aot|oxide)")
    idf_build_set_property(DEPENDENCIES_LOCK "${CMAKE_CURRENT_LIST_DIR}/dependencies.aot.lock")
endif()
idf_build_set_property(MINIMAL_BUILD ON)
project(m5_tab5_factory)
