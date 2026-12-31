package expo.modules.nativevideo

import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class VideoEffectsTest {
  private fun row(kind: String, start: Int, end: Int, amount: Double = 0.5) =
    JSONObject().put("kind", kind).put("start", start).put("end", end).put("intensity", amount)

  @Test fun orderIsIndependentOfWhichLayerStartedFirst() {
    val windows = videoEffects(JSONArray()
      .put(row("vhs", 100, 200))
      .put(row("grain", 0, 300))
      .put(row("blur", 200, 300)))
    assertEquals(listOf(
      setOf(VideoPreset.GRAIN, VideoPreset.VHS),
      setOf(VideoPreset.GRAIN, VideoPreset.BLUR)
    ), videoEffectPasses(windows))
    assertEquals(VideoPreset.GRAIN, windows.effectAt(0, 99)?.preset)
    assertEquals(VideoPreset.VHS, windows.effectAt(0, 100)?.preset)
    assertEquals(VideoPreset.GRAIN, windows.effectAt(1, 100)?.preset)
    assertEquals(VideoPreset.BLUR, windows.effectAt(1, 200)?.preset)
    assertNull(windows.effectAt(0, 300))
  }

  @Test fun elapsedAndPhaseUseOriginalWindowAcrossCuts() {
    val effect = videoEffects(JSONArray().put(row("zoomPunch", 500, 2500))).single()
    val params = FloatArray(4)
    effect.uniforms(2000, params)
    assertEquals(0.5f, params[0], 0f)
    assertEquals(1.5f, params[1], 0f)
    assertEquals(0.75f, params[2], 0f)
  }

  @Test fun disabledEffectsNeedNoPassAndDisjointEffectsShareOne() {
    val rows = JSONArray().put(row("bars", 0, 100, 0.0))
    assertEquals(0, videoEffectPasses(videoEffects(rows)).size)
    VideoPreset.values().forEachIndexed { index, preset ->
      rows.put(row(preset.id, index * 100, index * 100 + 100))
    }
    assertEquals(VideoPreset.values().toSet(), videoEffectPasses(videoEffects(rows)).single())
  }

  @Test fun repeatedPresetsCanOccupyFourLayers() {
    val rows = JSONArray()
    repeat(4) { rows.put(row("pulse", 0, 100)) }
    assertEquals(4, videoEffectPasses(videoEffects(rows)).size)
  }

  @Test(expected = IllegalArgumentException::class)
  fun rejectFiveOverlappingWindows() {
    val rows = JSONArray()
    repeat(5) { rows.put(row("pulse", it, 100)) }
    videoEffects(rows)
  }

  @Test(expected = IllegalArgumentException::class)
  fun rejectTooManyWindows() {
    val rows = JSONArray()
    repeat(33) { rows.put(row("pulse", it, it + 1)) }
    videoEffects(rows)
  }
}
