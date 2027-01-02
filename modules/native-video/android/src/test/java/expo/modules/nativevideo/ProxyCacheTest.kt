package expo.modules.nativevideo

import java.io.File
import org.junit.Assert.*
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder

class ProxyCacheTest {
  @get:Rule val temp = TemporaryFolder()

  @Test fun onlyHeavyLocalVideoAndSupportedSizes() {
    assertTrue(proxySource.matches("local:cam_1-2.mp4"))
    assertFalse(proxySource.matches("local:../cam.mp4"))
    assertFalse(proxySource.matches("https://example.org/cam.mp4"))
    assertNull(proxyPlan(1280,720,10000,360))
    assertNull(proxyPlan(1920,720,10000,720))
    assertNull(proxyPlan(1920,1080,10000,480))
    assertNull(proxyPlan(1920,1080,0,360))
    assertNull(proxyPlan(3840,2160,5_400_000,720))
    assertNull(proxyPlan(5000,500,10000,360))
    val landscape = requireNotNull(proxyPlan(1920,1080,60_000,540))
    assertEquals(960, landscape.width)
    assertEquals(540, landscape.height)
    val portrait = requireNotNull(proxyPlan(2160,3840,60_000,360))
    assertEquals(360, portrait.width)
    assertEquals(640, portrait.height)
  }

  @Test fun sourceReplacementInvalidatesCacheAndOnlyStaleFilesArePruned() {
    val imports = temp.newFolder("imports")
    val cache = temp.newFolder("proxies")
    val source = File(imports,"one.mp4").apply { writeText("video") }
    val old = File(cache,proxyStamp(source)+"-360.mp4").apply { writeText("old") }
    source.appendText("2")
    val current = File(cache,proxyStamp(source)+"-360.mp4").apply { writeText("ok") }
    assertNotEquals(old, current)
    val orphan = File(cache,"proxy-000.part").apply { writeText("partial") }
    pruneProxies(cache,imports,current,0)
    assertFalse(old.exists())
    assertFalse(orphan.exists())
    assertEquals("ok",current.readText())
    assertEquals("video2",source.readText())
    assertTrue(source.delete())
    pruneProxies(cache,imports,File(cache,"other.mp4"),0)
    assertFalse(current.exists())
  }

  @Test fun evictionStartsWithLeastRecentlyUsedFiles() {
    val imports = temp.newFolder("imports")
    val cache = temp.newFolder("proxies")
    val source = File(imports,"one.mp4").apply { writeText("video") }
    val stamp = proxyStamp(source)
    val oldest = File(cache,"$stamp-360.mp4").apply { writeText("old"); setLastModified(10000) }
    val recent = File(cache,"$stamp-540.mp4").apply { writeText("new") }
    org.junit.Assume.assumeTrue(cache.usableSpace > PROXY_LIMIT + PROXY_RESERVE)
    pruneProxies(cache, imports, File(cache,"$stamp-720.mp4"), PROXY_LIMIT - 3L)
    assertFalse(oldest.exists())
    assertTrue(recent.exists())
  }
}
