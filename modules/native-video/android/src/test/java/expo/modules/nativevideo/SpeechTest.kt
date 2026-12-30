package expo.modules.nativevideo

import org.junit.Assert.*
import org.junit.Test
import org.json.JSONObject
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.nio.ShortBuffer

class SpeechTest {
  @Test fun wavExcludesAdjacentCutsAndMixesStereo() {
    val pcm=SpeechPcm(1000,1)
    val samples=ShortArray(3*48*2){ i ->
      if(i/96==1) (if(i%2==0) 500 else 1500).toShort() else 5000
    }
    pcm.add(ShortBuffer.wrap(samples),0,48000,2)
    val wav=ByteBuffer.wrap(requireNotNull(pcm.wav())).order(ByteOrder.LITTLE_ENDIAN)
    assertEquals(44+32,wav.capacity())
    assertEquals(16000,wav.getInt(24))
    assertEquals(1,wav.getShort(22).toInt())
    for(i in 0..15)assertEquals(1000,wav.getShort(44+2*i).toInt())
  }
  @Test fun silentRangeDoesNotProduceAnUpload(){
    val pcm=SpeechPcm(0,1)
    pcm.add(ShortBuffer.wrap(ShortArray(48)),0,48000,1)
    assertNull(pcm.wav())
  }
  @Test fun parsesOnlyTimedContent() {
    val segments=speechRows(JSONObject("""{"segments":[{"start":0.15,"end":1.25,"text":"Halo"}]}"""),false,"secret")
    assertEquals(listOf(mapOf("start" to 150L,"end" to 1250L,"text" to "Halo")),segments["rows"])
    val words=speechRows(JSONObject("""{"words":[{"start":0.15,"end":1.25,"word":"Halo"}]}"""),false,"secret")
    assertEquals(segments["rows"],words["rows"])
    assertEquals("segment",segments["timing"])
    assertEquals("word",words["timing"])
    val annotations=JSONObject("""{"steps":[{"content":[{"annotations":[{"type":"word_info","text":"Halo","start_offset":"0.15s","end_offset":"1.25s"}]}]}]}""")
    assertEquals(words,speechRows(annotations,true,"secret"))
    for (json in listOf("""{"text":"no time"}""","""{"words":[{"start":1,"end":0.8,"word":"Hello"}]}""","""{"segments":[{"start":0,"end":1,"text":"a secret"}]}""")){
      assertThrows(Exception::class.java){ speechRows(JSONObject(json),false,"secret") }
    }
  }
  @Test fun destinationIsBoundToProviderAndCancelStopsBeforeNetwork(){
    assertEquals("https://example.org/v1/audio/transcriptions",speechEndpoint(requireNotNull(AiProvider.find("custom:https://example.org/v1"))))
    assertEquals("https://openrouter.ai/api/v1/audio/transcriptions",speechEndpoint(AiProvider.ROUTER))
    val job=SpeechJob("test")
    job.cancel()
    assertThrows(SpeechFailure::class.java){job.checkActive()}
  }
}
