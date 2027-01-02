package expo.modules.ngeklippush

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class PushModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("NgeklipPush")
    Constant("available") { false }
  }
}
