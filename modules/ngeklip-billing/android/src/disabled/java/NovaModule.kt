package expo.modules.ngeklipbilling

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class NovaModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("NgeklipNova")
    Constant("available") { false }
  }
}
