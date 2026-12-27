import type * as THREE from "three";
import type { PerspectiveCameraRig } from "../camera";
import type { CombatAiDirector } from "../ai";
import type { EnvironmentDirector } from "../environment";
import { applyWorldQuality, type WorldBuild } from "../world";
import { qualityConfig, type QualityConfig, type QualityPreset } from "../settings";

export interface QualityProbe {
  preset: QualityPreset;
  pixelRatio: number;
  shadowMapSize: number;
  shadowDistance: number;
  drawDistance: number;
  dynamicLights: number;
  postProcessing: boolean;
  aiTickScale: number;
  weatherVisible: number;
  foliageVisible: number;
  cameraFar: number;
}

export class QualityRuntime {
  preset: QualityPreset = "medium";
  config: QualityConfig = qualityConfig("medium");

  apply(
    preset: QualityPreset,
    world: WorldBuild,
    renderer: THREE.WebGLRenderer,
    rig: PerspectiveCameraRig,
    environment: EnvironmentDirector | null,
    ai: CombatAiDirector | null,
  ): QualityProbe {
    this.preset = preset;
    this.config = qualityConfig(preset);
    applyWorldQuality(world, this.config, renderer);
    renderer.toneMappingExposure = this.config.postProcessing ? 1.08 : 1.0;
    rig.camera.far = this.config.drawDistance;
    rig.camera.updateProjectionMatrix();
    if (ai) ai.tickScale = this.config.aiTickScale;
    let weatherVisible = 0;
    let foliageVisible = 0;
    environment?.group.traverse((obj) => {
      if (obj.name === "EZ_WeatherMotes") {
        const points = obj as THREE.Points;
        const count = points.geometry.getAttribute("position")?.count ?? 0;
        weatherVisible = Math.min(count, this.config.weatherParticles);
        points.visible = this.config.weatherParticles > 0;
        points.geometry.setDrawRange(0, weatherVisible);
      }
    });
    world.group.traverse((obj) => {
      if (!(obj as THREE.Object3D).name && obj.type !== "Group") return;
    });
    let foliageIndex = 0;
    world.group.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      const label = `${mesh.name} ${mesh.parent?.name ?? ""}`.toLowerCase();
      if (!/pine|shrub|fern|tree/.test(label) && mesh.geometry?.type !== "ConeGeometry") return;
      foliageIndex += 1;
      mesh.visible = foliageIndex <= this.config.foliageCount;
      if (mesh.visible) foliageVisible += 1;
    });
    return this.probe(renderer, rig, weatherVisible, foliageVisible);
  }

  probe(renderer: THREE.WebGLRenderer, rig: PerspectiveCameraRig, weatherVisible = 0, foliageVisible = 0): QualityProbe {
    return {
      preset: this.preset,
      pixelRatio: renderer.getPixelRatio(),
      shadowMapSize: this.config.shadowMapSize,
      shadowDistance: this.config.shadowDistance,
      drawDistance: this.config.drawDistance,
      dynamicLights: this.config.dynamicLights,
      postProcessing: this.config.postProcessing,
      aiTickScale: this.config.aiTickScale,
      weatherVisible,
      foliageVisible,
      cameraFar: rig.camera.far,
    };
  }
}
