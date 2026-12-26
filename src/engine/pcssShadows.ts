import * as THREE from 'three';

let pcssInstalled = false;

const PCSS_HELPERS = `
  // 16-tap Vogel/Poisson disk for crisp banding-free PCSS blocker search & variable PCF filtering
  const vec2 pcssPoisson[16] = vec2[16](
    vec2( -0.94201624, -0.39906216 ), vec2(  0.94558609, -0.76890725 ),
    vec2( -0.09418410, -0.92938870 ), vec2(  0.34495938,  0.29387760 ),
    vec2( -0.91588581,  0.45771432 ), vec2( -0.81544232, -0.87912464 ),
    vec2( -0.38277543,  0.27676845 ), vec2(  0.97484398,  0.75648379 ),
    vec2(  0.44323325, -0.97511554 ), vec2(  0.53742981, -0.47373420 ),
    vec2( -0.26496911, -0.41893023 ), vec2(  0.79197514,  0.19090188 ),
    vec2( -0.24188840,  0.99706507 ), vec2( -0.81409955,  0.91437590 ),
    vec2(  0.19984126,  0.78641367 ), vec2(  0.14383161, -0.14100790 )
  );

  float pcssInterleavedNoise( vec2 p ) {
    return fract( 52.9829189 * fract( dot( p, vec2( 0.06711056, 0.00583715 ) ) ) );
  }

  float pcssSampleDepth( sampler2D shadowMap, vec2 uv ) {
    return unpackRGBAToDepth( texture2D( shadowMap, uv ) );
  }

  float pcssShadow( sampler2D shadowMap, vec2 shadowMapSize, vec4 shadowCoord, float radiusScale ) {
    vec2 uv = shadowCoord.xy;
    float zReceiver = shadowCoord.z;
    vec2 texel = 1.0 / max( shadowMapSize, vec2( 1.0 ) );

    // Per-pixel rotation removes structured stippling without requiring high sample counts
    float angle = pcssInterleavedNoise( gl_FragCoord.xy ) * 6.2831853;
    float ca = cos( angle );
    float sa = sin( angle );
    mat2 rot = mat2( ca, -sa, sa, ca );

    // Step 1: Blocker search (find average occluder depth closer to light than receiver)
    float searchRadius = 6.5 * max( 0.75, radiusScale * 0.4 );
    float blockerSum = 0.0;
    float blockerCount = 0.0;
    for ( int i = 0; i < 8; i++ ) {
      vec2 offset = ( rot * pcssPoisson[ i * 2 ] ) * texel * searchRadius;
      float sampleD = pcssSampleDepth( shadowMap, uv + offset );
      if ( sampleD < zReceiver ) {
        blockerSum += sampleD;
        blockerCount += 1.0;
      }
    }

    // Early out when fully lit
    if ( blockerCount < 0.5 ) return 1.0;

    // Step 2: Penumbra size estimation (contact-hardening: tight at contact, soft far away)
    float avgBlocker = blockerSum / blockerCount;
    float distToBlocker = max( 0.0, zReceiver - avgBlocker );
    float penumbraTexels = clamp( distToBlocker * 280.0 * max( 0.85, radiusScale * 0.5 ) + 0.65, 0.65, 9.5 );

    // Step 3: Variable-radius Poisson PCF filter
    float lit = 0.0;
    for ( int i = 0; i < 16; i++ ) {
      vec2 offset = ( rot * pcssPoisson[ i ] ) * texel * penumbraTexels;
      lit += step( zReceiver, pcssSampleDepth( shadowMap, uv + offset ) );
    }
    return lit * ( 1.0 / 16.0 );
  }
`;

/**
 * Installs Percentage-Closer Soft Shadows (PCSS) into Three.js's built-in
 * SHADOWMAP_TYPE_PCF_SOFT chunk so every PBR material receives contact-hardening
 * soft shadows from deck railings, fractal branches, and props.
 * Must be called once before compiling materials.
 */
export function enablePCSSShadows(): void {
  if (pcssInstalled) return;
  const chunk = THREE.ShaderChunk.shadowmap_pars_fragment;
  if (chunk.includes('pcssShadow(')) {
    pcssInstalled = true;
    return;
  }

  const startMarker = '#elif defined( SHADOWMAP_TYPE_PCF_SOFT )';
  const endMarker = '#elif defined( SHADOWMAP_TYPE_VSM )';
  const startIdx = chunk.indexOf(startMarker);
  const endIdx = chunk.indexOf(endMarker);
  if (startIdx === -1 || endIdx === -1 || endIdx <= startIdx) {
    return;
  }

  const insertHelperAt = chunk.indexOf('float getShadow(');
  if (insertHelperAt === -1) return;

  const replacement = `${startMarker}
			shadow = pcssShadow( shadowMap, shadowMapSize, shadowCoord, shadowRadius );
		`;

  const updated =
    chunk.slice(0, insertHelperAt) +
    PCSS_HELPERS +
    chunk.slice(insertHelperAt, startIdx) +
    replacement +
    chunk.slice(endIdx);

  THREE.ShaderChunk.shadowmap_pars_fragment = updated;
  pcssInstalled = true;
}
