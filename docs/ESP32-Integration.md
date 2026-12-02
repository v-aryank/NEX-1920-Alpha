# ESP32 integration

## Contents and build

Firmware source lives in `firmware/esp32`, uses PlatformIO Arduino, ArduinoJson 7 and WebSocketsServer. Install PlatformIO, then run `pio run -d firmware/esp32 -e esp32`; flash with `pio run -d firmware/esp32 -e esp32 -t upload`. Connect the USB serial monitor at 115200 baud. This image is configured for the ESP32 DevKit target; verify the exact board/module before selecting it.

## First vehicle profile: L298N, two motors per side

The current firmware target is PlatformIO `esp32dev` (Espressif ESP32 Dev Module), not a board-specific pin map for every board sold as “DEVKITV1.” The candidate below targets a classic ESP32-WROOM-32 module. Confirm the exact module marking, board revision, and schematic before treating the pinout as applicable. The firmware still has no default motor GPIOs.

The firmware has two logical differential-drive channels. For this vehicle, the intended logical profile is `driver: "l298n"` and `vehicle: "4wd"`: the left channel controls the two left motors together and the right channel controls the two right motors together. There is no independent four-motor control. Channel fields map as follows:

| Firmware field | L298N signal | Candidate GPIO/value | Firmware validator |
|---|---|---:|---|
| `pins.left.in1` | IN1 | GPIO16 | Pass |
| `pins.left.in2` | IN2 | GPIO17 | Pass |
| `pins.left.pwm` | ENA | GPIO25 | Pass |
| `pins.right.in1` | IN3 | GPIO18 | Pass |
| `pins.right.in2` | IN4 | GPIO19 | Pass |
| `pins.right.pwm` | ENB | GPIO26 | Pass |
| `pins.standby` | Not used by L298N | `-1` | Pass |

All six GPIOs are distinct and are in the firmware's accepted DevKit/WROOM GPIO set. In Espressif's classic ESP32-WROOM-32 pin definitions, these are I/O-capable pins and none is one of the ESP32 strapping pins. GPIO18/19 also have VSPI alternate functions, so do not assign SPI to those pins elsewhere. GPIO16/17 availability is module-specific: Espressif's DevKitC guide lists them as usable on WROOM/SOLO-1 boards, but other variants (including some PSRAM modules) may reserve them. GPIO25/26 also have ADC/DAC alternate functions; this profile uses them as GPIO PWM outputs. This is a source-checked candidate only, not physical verification of the user's exact board, module, header labels, wiring, or L298N breakout. See the [classic ESP32-WROOM-32 datasheet](https://www.espressif.com/sites/default/files/documentation/esp32-wroom-32_datasheet_en.pdf), [Espressif DevKitC pin layout](https://docs.espressif.com/projects/esp-dev-kits/en/latest/esp32/esp32-devkitc/user_guide.html), and [strapping-pin guidance](https://docs.espressif.com/projects/esp-hardware-design-guidelines/en/latest/esp32/schematic-checklist.html#strapping-pins).

The current validator accepts GPIOs 4, 13, 14, 16–19, 21–23, 25–27, and 32–33 for this declared ESP32 DevKit/WROOM profile. That is a candidate set, not a selected wiring map or a substitute for checking the exact board revision. It excludes the classic ESP32 strapping pins (GPIO0, 2, 5, 12, and 15), flash-connected pins, UART0 pins, and input-only pins. Recheck against the exact board/module before using any candidate. See the [Espressif DevKitC pin layout](https://docs.espressif.com/projects/esp-dev-kits/en/latest/esp32/esp32-devkitc/user_guide.html) and [ESP32 strapping-pin guidance](https://docs.espressif.com/projects/esp-hardware-design-guidelines/en/latest/esp32/schematic-checklist.html#strapping-pins); board clones/revisions still need their own schematic review.

Firmware defaults are 1 kHz PWM, 10-bit resolution, `max_pwm: 700`, zero minimum effective PWM, zero acceleration/deceleration ramps, steering sensitivity 1.0, and no channel inversion. These are existing software defaults only; they are not a validated speed, current, motor-voltage, or thermal limit. `max_pwm: 700` is 700/1023 of the configured 10-bit duty range. The installed Arduino-ESP32 core provides per-pin `analogWriteFrequency`, `analogWriteResolution`, and `analogWrite` calls; the PlatformIO build verifies these APIs compile for the selected framework, but does not measure their physical PWM output. See the [Arduino-ESP32 LEDC/analogWrite API](https://docs.espressif.com/projects/arduino-esp32/en/latest/api/ledc.html).

## First configuration over USB serial

Unconfigured firmware keeps its software control path disarmed, does not initialize motor GPIOs, and cannot arm. At the serial monitor, send one JSON object on a single line ending in newline. This candidate profile intentionally remains rejected by firmware: `current_verified` is false and the current limit is zero. The GPIOs below document the proposed pin map but do not unlock provisioning. Keep those gate values unchanged until the exact board/module pinout, L298N module, motor data, supply, and combined current/thermal limits are verified.

```json
{"current_verified":false,"driver":"l298n","vehicle":"4wd","pins":{"left":{"in1":16,"in2":17,"pwm":25},"right":{"in1":18,"in2":19,"pwm":26},"standby":-1},"combined_current_limit_ma":0,"max_pwm":700,"min_effective_pwm":0,"steering_sensitivity":1.0,"acceleration_ramp_ms":0,"deceleration_ramp_ms":0,"pwm_frequency_hz":1000,"pwm_resolution_bits":10,"invert_left":false,"invert_right":false,"port":81,"ap":{"ssid":"","password":""},"station":{"ssid":"","password":""}}
```

Configuration numbers must be integer JSON values in range; fractional, negative unsigned fields, wrong types, invalid lengths, unsupported enum values and invalid pin mappings are rejected. The profile gate requires a nonzero combined current limit and `current_verified: true`; the firmware cannot verify the submitted number. For this L298N profile, keep `standby:-1`; ENA/ENB correspond to channel PWM and IN1..IN4 to direction pins. The six candidate output pins pass the code allowlist and uniqueness checks, but this file does not claim they were checked against the physical board or wired. Before a profile is configured, telemetry omits `driver` and `vehicle` rather than reporting enum defaults as hardware facts.

On successful provisioning, firmware stores the values in ESP32 NVS, checks each write, and commits a profile-valid marker last. A failed or interrupted write leaves motor arming disabled. Firmware versions predating the marker require re-provisioning once. Configuration confirms without echoing credentials. Reboot to apply. A blank AP password causes a random WPA2 key to be generated and printed once for that boot; save it before disconnecting USB. Station credentials are optional. The firmware starts AP+STA mode. Station reconnection retries every 15 seconds without blocking control processing. Local serial setup is intended for a trusted USB connection; protect device access and stored credentials.

## Communication-only ESP32 test (unconfigured profile)

This test requires the current firmware image to already be on the board and its NVS motor profile to be unconfigured. Do not provision the candidate JSON above. Keep the L298N, every motor, and motor power disconnected. If there may be a previously committed motor profile in NVS, do not assume a rejected candidate clears it; stop if the serial/telemetry checks below do not show an unconfigured device.

1. Connect only the ESP32 USB cable. Open a serial monitor at **115200 baud** and reset the board. On a fresh/unconfigured image, expect `MOTOR OUTPUTS DISABLED: hardware profile missing or invalid.`, a generated AP key, `AP STARTED`, `AP SSID: NEXDRIVE-<device suffix>`, `AP IP: <address>`, then `NEXDRIVE firmware ready...`. No `CONFIG STORED` message should appear. The AP key is random when no AP password is stored and is printed for that boot. If serial reports `AP START FAILED`, stop; the printed IP is not proof that the AP is available.
2. On the laptop or phone, join the printed `NEXDRIVE-...` Wi-Fi network using the printed key. The AP normally has no Internet connection; stay connected to it. Use the printed AP IP (commonly `192.168.4.1`) and WebSocket port `81`.
3. Open NEXDRIVE and select **Configuration** / **Settings**. Under **Connection**, set **WEBSOCKET ENDPOINT** to `ws://<printed AP IP>:81` (for example `ws://192.168.4.1:81`) and select **Test & connect**. The browser and device must be on the same AP network.
4. Expected app state: connection becomes **CONNECTED** / **WEBSOCKET ACTIVE**, and the handshake-complete notice appears. Telemetry identifies `simulated:false`, board `esp32dev`, `watchdog: unconfigured`, `armed:false`, and zero logical outputs. Unconfigured telemetry omits the `driver` and `vehicle` profile fields; sensorless battery/speed remain unavailable.
5. Open **Vehicle control**. The link is active, inputs are **PREVIEW ONLY**, and control remains locked. With no motor hardware connected, optionally press **ENABLE CONTROL** to verify the firmware rejects arm with `hardware_configuration_invalid`; the app must stay locked. Do not treat preview movement as drive output.
6. Disconnect from the dashboard or close NEXDRIVE when finished. Rebooting generates a new AP password if no password was stored, so read the serial output again on the next boot.

`hello` and telemetry are accepted before a motor profile is configured. `arm` is rejected unless the NVS profile is committed and valid. Firmware now also requires that committed-and-valid state before calling `MotorDriver::begin()`. With that gate false, motor GPIOs are not initialized, and the drive command path remains unauthorized. This verifies firmware software behavior only; the test does not measure physical pin levels during reset.

## Connect the app

With no stored AP credentials, firmware starts an AP named `NEXDRIVE-<device suffix>`, prints its random password and AP IP to USB serial, and listens on WebSocket port 81. Save that password from serial output. In app Settings, enter `ws://<printed AP IP>:81` (usually `ws://192.168.4.1:81` for the default soft AP) and connect. If you provision station credentials, join the same trusted LAN and use the station IP printed over serial or reported in telemetry. The app waits for protocol v1 hello acknowledgement, then remains locked until explicit matching arm acknowledgement. The app uses the same protocol for the ESP32 and simulator; only the endpoint changes.

The device can accept a hello while unconfigured, but will reject arm until a valid hardware profile has been committed and applied after reboot. This permits network/protocol checks without enabling motor control.

## Driver and vehicle constraints

TB6612 uses two direction GPIOs and one PWM per channel plus shared STBY; L298N uses two direction GPIOs and enable PWM per channel. Firmware initializes direction low and PWM zero once a valid motor profile is applied in `setup()`; L298N EN outputs are written to zero for STOP. See the [ST L298 datasheet](https://www.st.com/resource/en/datasheet/cd00000240.pdf), then check the exact breakout schematic and ENA/ENB jumper arrangement. Do not assume the jumper can remain installed while the ESP32 drives EN. During reset, ESP32 pins are not under this firmware's control; board/module pulls and any enable jumpers determine the physical state until `setup()` configures pins. No reset-time physical disable has been measured. Validate logic levels and board compatibility from the specific module documentation. 4WD means the two motors per side share that side's logical channel; it does not mean independent motor control. Do not parallel all four motors on one channel. Verify each side's pair startup/stall current and driver/supply thermal capability before connecting either pair.

## First-vehicle preflight checklist

1. Confirm the ESP32 module marking, board revision, and header pinout against its schematic; write down six unique approved GPIO assignments.
2. Identify the exact L298N module and confirm its ENA/ENB jumpers, motor-supply path, logic input levels, grounds, and thermal arrangement from that module's documentation.
3. Identify the exact BO motor part/specification and obtain its rated voltage and stall/startup current at the intended operating voltage. Verify the sum for each two-motor side against the exact driver module and supply limits.
4. Keep all motors and motor supply disconnected while provisioning. Use `current_verified:true` only after the values above have been checked; never invent a combined current limit.
5. After provisioning/reboot, verify `driver=l298n`, `vehicle=4wd`, reported profile, Wi-Fi handshake, and STOP/disconnect behavior with motors still disconnected.
6. Before any powered test, check polarity and continuity with power disconnected, raise the wheels, use a current-limited supply where possible, and place an independent power disconnect within reach. Start the later motor test at a conservative configured PWM and stop on unexpected current, heat, motion, or reset.

The app's battery/speed readings stay blank unless sensor-backed values are received. Current outputs in telemetry are logical normalized commands, not measured wheel motion. Firmware watchdog state reports software configuration/activity; it cannot confirm actual driver wiring or mechanical stopping. Use physical power disconnect and follow `docs/Testing-Plan.md` for bring-up.
