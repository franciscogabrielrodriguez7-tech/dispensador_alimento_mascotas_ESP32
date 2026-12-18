#pragma once
#include <stdarg.h>
#include <stdio.h>

#ifndef NATIVE_ENV
#include <Arduino.h>
#endif

enum class LogLevel { DEBUG, INFO, WARN, ERROR };

// Uniform serial logging facade (spec Req 10). Header-only so both the ESP32
// build and the host-side unit tests link the same implementation.
class Logger {
public:
    static void log(LogLevel level, const char* module, const char* message) {
        emit(levelName(level), module, message ? message : "");
    }

    static void logf(LogLevel level, const char* module, const char* fmt, ...) {
        char buffer[256];
        va_list args;
        va_start(args, fmt);
        vsnprintf(buffer, sizeof(buffer), fmt, args);
        va_end(args);
        emit(levelName(level), module, buffer);
    }

private:
    static const char* levelName(LogLevel level) {
        switch (level) {
            case LogLevel::DEBUG: return "DEBUG";
            case LogLevel::INFO:  return "INFO";
            case LogLevel::WARN:  return "WARN";
            case LogLevel::ERROR: return "ERROR";
        }
        return "?";
    }

    static void emit(const char* level, const char* module, const char* message) {
#ifdef NATIVE_ENV
        printf("[%s][%s] %s\n", level, module, message);
#else
        Serial.printf("[%s][%s] %s\n", level, module, message);
#endif
    }
};
