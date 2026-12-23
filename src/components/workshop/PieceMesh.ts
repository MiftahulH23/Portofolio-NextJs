import { BatchedMesh, type Texture } from "three";

/**
 * Many pieces in one drawing call. Unlike three's own, it can be used again after `dispose`, like every other
 * mesh: React's development mode cleans up each component once and then goes on with it.
 */
export class PieceMesh extends BatchedMesh {
  override dispose() {
    const { _matricesTexture, _indirectTexture, _colorsTexture } = this as unknown as Record<string, Texture | null>;
    this.geometry.dispose();
    // Only what is on the graphics card goes; it is sent again when next drawn.
    for (const t of [_matricesTexture, _indirectTexture, _colorsTexture]) t?.dispose();
    return this;
  }
}
