import {
    Mesh,
    MeshStandardMaterial,
    ShaderChunk,
    type Material,
    type Object3D,
    type Texture,
} from 'three';

type Role = 'skin' | 'eyes' | 'hair';

// Light travels under the skin, and red light the farthest: the edge of a shadow on a cheek is soft
// and warm. The division keeps the amount of light the same.
const SOFT_SKIN = `
void examinerDirect(const in IncidentLight light, const in vec3 pos, const in vec3 n,
        const in vec3 viewDir, const in vec3 coatNormal, const in PhysicalMaterial surface,
        inout ReflectedLight reflected) {
    RE_Direct_Physical(light, pos, n, viewDir, coatNormal, surface, reflected);
    float nl = dot(n, light.direction);
    vec3 width = vec3(0.34, 0.17, 0.10);
    vec3 wrapped = max(vec3(0.0), nl + width) / ((1.0 + width) * (1.0 + width));
    reflected.directDiffuse += light.color * BRDF_Lambert(surface.diffuseContribution)
        * (wrapped - saturate(nl)) * 0.38;
}
#undef RE_Direct
#define RE_Direct examinerDirect
`;

// The iris lies a little behind the cornea. It is the dark part of the picture of the eye.
const DEEP_IRIS = `
#if defined(USE_MAP) && defined(USE_NORMALMAP_TANGENTSPACE)
    vec3 eyeView = normalize(vViewPosition);
    vec2 slope = vec2(dot(eyeView, tbn[0]), dot(eyeView, tbn[1]));
    float iris = 1.0 - smoothstep(0.06, 0.24, sampledDiffuseColor.g);
    vec3 inset = texture2D(map, vMapUv - slope * 0.012).rgb;
    diffuseColor.rgb *= mix(vec3(1.0), (inset + 0.01) / (sampledDiffuseColor.rgb + 0.01), iris);
#endif
`;

const FINISH: Record<Role, string> = {
    // Light that shines through ears and along the cheeks, and the shine of lips.
    skin: `
        float edge = 1.0 - saturate(dot(nonPerturbedNormal, geometryViewDir));
        float scatter = edge * edge * saturate(dot(nonPerturbedNormal, keyDirection) + 0.24);
        outgoingLight += diffuseColor.rgb * vec3(0.24, 0.072, 0.038) * keyColor * scatter;
        #ifdef USE_ROUGHNESSMAP
            float wet = 1.0 - smoothstep(0.36, 0.57, texelRoughness.g);
            float gloss = pow(saturate(dot(normal, normalize(keyDirection + geometryViewDir))), 58.0);
            outgoingLight += keyColor * wet * gloss * 0.022;
        #endif
    `,
    // The window in the eyes. Without it a face looks lifeless.
    eyes: `
        vec3 ray = reflect(-geometryViewDir, nonPerturbedNormal);
        float d = length(ray - keyDirection);
        float radius = clamp(fwidth(d) * 0.52, 0.13, 0.32);
        float glint = 1.0 - smoothstep(radius * 0.28, radius, d);
        float rim = pow(1.0 - saturate(dot(nonPerturbedNormal, geometryViewDir)), 5.0);
        outgoingLight += keyColor * (glint * (0.16 / radius) + rim * 0.035);
    `,
    // Two highlights along the strands: a sharp one, and a wide one in the colour of the hair.
    hair: `
        #ifdef USE_NORMALMAP_TANGENTSPACE
            vec3 strand = tbn[1] - normal * dot(tbn[1], normal);
            float len2 = dot(strand, strand);
            strand *= inversesqrt(max(len2, 1e-5));
            float along = dot(strand, normalize(keyDirection + geometryViewDir));
            float width = max(fwidth(along), 0.001);
            float sheen = pow(saturate(1.0 - along * along), 36.0);
            float shifted = along - 0.19;
            float second = pow(saturate(1.0 - shifted * shifted), 12.0);
            vec3 tint = mix(vec3(1.0), sqrt(diffuseColor.rgb), 0.55);
            outgoingLight += keyColor * (tint * sheen * 0.028 + diffuseColor.rgb * second * 0.07)
                * saturate(dot(normal, keyDirection)) * smoothstep(0.0, 0.02, len2)
                / (1.0 + 4.0 * width);
        #endif
    `,
};

const materialsOf = (node: Mesh): Material[] =>
    Array.isArray(node.material) ? node.material : [node.material];

/** Files from before BandUp carry the names of RoleCue. */
const roleOf = ({ userData }: Material): Role | null => {
    const role: unknown =
        userData.bandupSurface ??
        String(userData.roleCueSurface ?? '').replace(/^v1:/, '');
    return role === 'skin' || role === 'eyes' || role === 'hair' ? role : null;
};

function dress(material: MeshStandardMaterial, role: Role) {
    material.customProgramCacheKey = () => `examiner-${role}`;
    material.onBeforeCompile = (shader) => {
        let code = shader.fragmentShader;
        if (role === 'skin')
            code = code.replace(
                '#include <lights_physical_pars_fragment>',
                `$&${SOFT_SKIN}`,
            );
        if (role === 'eyes')
            code = code.replace(
                '#include <normal_fragment_maps>',
                `$&${DEEP_IRIS}`,
            );
        shader.fragmentShader = code.replace(
            '#include <opaque_fragment>',
            `#if NUM_DIR_LIGHTS > 0
                vec3 keyDirection = directionalLights[0].direction;
                vec3 keyColor = directionalLights[0].color;
                ${FINISH[role]}
            #endif
            $&`,
        );
    };
}

/** Shading for skin, eyes and hair, which the converter has marked. */
export function dressExaminer(root: Object3D) {
    root.traverse((node) => {
        if (!(node instanceof Mesh)) return;
        const materials = materialsOf(node);
        for (const material of materials) {
            const role = roleOf(material);
            if (role && material instanceof MeshStandardMaterial)
                dress(material, role);
        }
        // Lashes are cards with holes: their shadow would be a rectangle.
        node.castShadow = materials.every(({ transparent }) => !transparent);
        node.receiveShadow = node.castShadow;
        // The bones move it far away from where it was measured.
        node.frustumCulled = false;
    });
}

// The baked light holds every lamp and the light between the walls already. Reflections stay.
const BAKED_MAPS = ShaderChunk.lights_fragment_maps.replace(
    'irradiance += getIBLIrradiance( geometryNormal );',
    '',
);

/** Lights the room with what Blender calculated instead of with lamps. */
export function bakeLight(root: Object3D, light: Texture, strength: number) {
    root.traverse((node) => {
        if (!(node instanceof Mesh) || !node.geometry.hasAttribute('uv1'))
            return;
        for (const material of materialsOf(node)) {
            if (!(material instanceof MeshStandardMaterial)) continue;
            material.lightMap = light;
            material.lightMapIntensity = strength;
            material.customProgramCacheKey = () => 'baked';
            material.onBeforeCompile = (shader) => {
                shader.fragmentShader = shader.fragmentShader
                    .replace(
                        '#include <lights_physical_pars_fragment>',
                        '$&\n#undef RE_Direct\n',
                    )
                    .replace('#include <lights_fragment_maps>', BAKED_MAPS);
            };
        }
    });
}

export function dispose(root: Object3D) {
    root.traverse((node) => {
        if (!(node instanceof Mesh)) return;
        node.geometry.dispose();
        for (const material of materialsOf(node)) {
            for (const value of Object.values(material))
                if ((value as Texture | null)?.isTexture)
                    (value as Texture).dispose();
            material.dispose();
        }
    });
}
