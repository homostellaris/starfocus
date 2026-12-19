export interface Vector3D {
	forward: number
	right: number
	up: number
}

export interface ProjectedPoint {
	x: number
	y: number
	depth: number
}

export interface IsometricCamera {
	viewDirection: Vector3D
	cameraRight: Vector3D
	cameraUp: Vector3D
	scale: number
	originX: number
	originY: number
}

export type FaceOrientation =
	| 'top'
	| 'bottom'
	| 'front'
	| 'back'
	| 'right'
	| 'left'

export interface MeshFace {
	vertices: Vector3D[]
	material: string
	partIdentifier: string
	layerOrder: number
	shadeBias?: number
	isDecal?: boolean
	isEmissive?: boolean
	skipOutline?: boolean
	highlightTopEdge?: boolean
	forceDoubleSided?: boolean
}

export interface FaceMaterialMap {
	default: string
	top?: string
	bottom?: string
	front?: string
	back?: string
	right?: string
	left?: string
}

export interface MeshFaceOptions {
	layerOrder?: number
	shadeBias?: number
	isDecal?: boolean
	isEmissive?: boolean
	skipOutline?: boolean
	highlightTopEdge?: boolean
	forceDoubleSided?: boolean
}

export function createIsometricCamera({
	yawDegrees = 43,
	pitchDegrees = 36,
	scale,
	originX,
	originY,
}: {
	yawDegrees?: number
	pitchDegrees?: number
	scale: number
	originX: number
	originY: number
}): IsometricCamera {
	const yawRadians = (yawDegrees * Math.PI) / 180
	const pitchRadians = (pitchDegrees * Math.PI) / 180
	const cosYaw = Math.cos(yawRadians)
	const sinYaw = Math.sin(yawRadians)
	const cosPitch = Math.cos(pitchRadians)
	const sinPitch = Math.sin(pitchRadians)

	return {
		viewDirection: {
			forward: cosYaw * cosPitch,
			right: sinYaw * cosPitch,
			up: sinPitch,
		},
		cameraRight: {
			forward: -sinYaw,
			right: cosYaw,
			up: 0,
		},
		cameraUp: {
			forward: -cosYaw * sinPitch,
			right: -sinYaw * sinPitch,
			up: cosPitch,
		},
		scale,
		originX,
		originY,
	}
}

export function createTopDownCamera({
	tiltDegrees = -9,
	scale,
	originX,
	originY,
}: {
	tiltDegrees?: number
	scale: number
	originX: number
	originY: number
}): IsometricCamera {
	const tiltRadians = (tiltDegrees * Math.PI) / 180
	const cosTilt = Math.cos(tiltRadians)
	const sinTilt = Math.sin(tiltRadians)

	return {
		viewDirection: {
			forward: -sinTilt,
			right: 0,
			up: cosTilt,
		},
		cameraRight: {
			forward: 0,
			right: 1,
			up: 0,
		},
		cameraUp: {
			forward: cosTilt,
			right: 0,
			up: sinTilt,
		},
		scale,
		originX,
		originY,
	}
}

export function projectPoint(
	camera: IsometricCamera,
	point: Vector3D,
): ProjectedPoint {
	const horizontal = dotProduct(point, camera.cameraRight)
	const vertical = dotProduct(point, camera.cameraUp)
	const depth = dotProduct(point, camera.viewDirection)

	return {
		x: camera.originX + horizontal * camera.scale,
		y: camera.originY - vertical * camera.scale,
		depth,
	}
}

export function dotProduct(first: Vector3D, second: Vector3D): number {
	return (
		first.forward * second.forward +
		first.right * second.right +
		first.up * second.up
	)
}

export function subtractVectors(first: Vector3D, second: Vector3D): Vector3D {
	return {
		forward: first.forward - second.forward,
		right: first.right - second.right,
		up: first.up - second.up,
	}
}

export function addVectors(first: Vector3D, second: Vector3D): Vector3D {
	return {
		forward: first.forward + second.forward,
		right: first.right + second.right,
		up: first.up + second.up,
	}
}

export function scaleVector(vector: Vector3D, factor: number): Vector3D {
	return {
		forward: vector.forward * factor,
		right: vector.right * factor,
		up: vector.up * factor,
	}
}

export function crossProduct(first: Vector3D, second: Vector3D): Vector3D {
	return {
		forward: first.right * second.up - first.up * second.right,
		right: first.up * second.forward - first.forward * second.up,
		up: first.forward * second.right - first.right * second.forward,
	}
}

export function normalizeVector(vector: Vector3D): Vector3D {
	const length = Math.hypot(vector.forward, vector.right, vector.up)
	if (length < 1e-6) {
		return { forward: 0, right: 0, up: 1 }
	}
	return {
		forward: vector.forward / length,
		right: vector.right / length,
		up: vector.up / length,
	}
}

export function computeFaceNormal(vertices: Vector3D[]): Vector3D {
	if (vertices.length < 3) {
		return { forward: 0, right: 0, up: 1 }
	}
	const edgeOne = subtractVectors(vertices[1], vertices[0])
	const edgeTwo = subtractVectors(vertices[2], vertices[0])
	return normalizeVector(crossProduct(edgeOne, edgeTwo))
}

export function mirrorPointAcrossCenter(
	point: Vector3D,
	side: -1 | 1,
): Vector3D {
	return {
		forward: point.forward,
		right: point.right * side,
		up: point.up,
	}
}

export class IsometricMeshBuilder {
	readonly faces: MeshFace[] = []

	addPolygon(
		vertices: Vector3D[],
		material: string,
		partIdentifier: string,
		options: MeshFaceOptions = {},
	): void {
		this.faces.push({
			vertices,
			material,
			partIdentifier,
			layerOrder: options.layerOrder ?? 0,
			shadeBias: options.shadeBias ?? 0,
			isDecal: options.isDecal ?? false,
			isEmissive: options.isEmissive ?? false,
			skipOutline: options.skipOutline ?? false,
			highlightTopEdge: options.highlightTopEdge ?? false,
			forceDoubleSided: options.forceDoubleSided ?? false,
		})
	}

	addMirroredPolygon(
		vertices: Vector3D[],
		side: -1 | 1,
		material: string,
		partIdentifier: string,
		options: MeshFaceOptions = {},
	): void {
		const mapped = vertices.map(vertex => mirrorPointAcrossCenter(vertex, side))
		const ordered = side === -1 ? [...mapped].reverse() : mapped
		this.addPolygon(ordered, material, partIdentifier, options)
	}

	addHexahedron({
		bottomBackLeft,
		bottomBackRight,
		bottomFrontRight,
		bottomFrontLeft,
		topBackLeft,
		topBackRight,
		topFrontRight,
		topFrontLeft,
		materials,
		partIdentifier,
		options = {},
	}: {
		bottomBackLeft: Vector3D
		bottomBackRight: Vector3D
		bottomFrontRight: Vector3D
		bottomFrontLeft: Vector3D
		topBackLeft: Vector3D
		topBackRight: Vector3D
		topFrontRight: Vector3D
		topFrontLeft: Vector3D
		materials: string | FaceMaterialMap
		partIdentifier: string
		options?: MeshFaceOptions
	}): void {
		const resolveMaterial = (orientation: FaceOrientation): string => {
			if (typeof materials === 'string') {
				return materials
			}
			return materials[orientation] ?? materials.default
		}

		// Outward counter-clockwise winding in right-handed (forward, right, up) space
		const quadDefinitions: Array<{
			orientation: FaceOrientation
			vertices: Vector3D[]
		}> = [
			{
				orientation: 'top',
				vertices: [topBackLeft, topFrontLeft, topFrontRight, topBackRight],
			},
			{
				orientation: 'bottom',
				vertices: [
					bottomBackLeft,
					bottomBackRight,
					bottomFrontRight,
					bottomFrontLeft,
				],
			},
			{
				orientation: 'front',
				vertices: [
					bottomFrontLeft,
					bottomFrontRight,
					topFrontRight,
					topFrontLeft,
				],
			},
			{
				orientation: 'back',
				vertices: [bottomBackRight, bottomBackLeft, topBackLeft, topBackRight],
			},
			{
				orientation: 'right',
				vertices: [
					bottomFrontRight,
					bottomBackRight,
					topBackRight,
					topFrontRight,
				],
			},
			{
				orientation: 'left',
				vertices: [
					bottomBackLeft,
					bottomFrontLeft,
					topFrontLeft,
					topBackLeft,
				],
			},
		]

		for (const quad of quadDefinitions) {
			this.addPolygon(
				quad.vertices,
				resolveMaterial(quad.orientation),
				partIdentifier,
				options,
			)
		}
	}

	addMirroredHexahedron({
		side,
		bottomBackInner,
		bottomBackOuter,
		bottomFrontOuter,
		bottomFrontInner,
		topBackInner,
		topBackOuter,
		topFrontOuter,
		topFrontInner,
		materials,
		partIdentifier,
		options = {},
	}: {
		side: -1 | 1
		bottomBackInner: Vector3D
		bottomBackOuter: Vector3D
		bottomFrontOuter: Vector3D
		bottomFrontInner: Vector3D
		topBackInner: Vector3D
		topBackOuter: Vector3D
		topFrontOuter: Vector3D
		topFrontInner: Vector3D
		materials: string | FaceMaterialMap
		partIdentifier: string
		options?: MeshFaceOptions
	}): void {
		const mapPoint = (point: Vector3D): Vector3D =>
			mirrorPointAcrossCenter(point, side)

		if (side === 1) {
			this.addHexahedron({
				bottomBackLeft: mapPoint(bottomBackInner),
				bottomBackRight: mapPoint(bottomBackOuter),
				bottomFrontRight: mapPoint(bottomFrontOuter),
				bottomFrontLeft: mapPoint(bottomFrontInner),
				topBackLeft: mapPoint(topBackInner),
				topBackRight: mapPoint(topBackOuter),
				topFrontRight: mapPoint(topFrontOuter),
				topFrontLeft: mapPoint(topFrontInner),
				materials,
				partIdentifier,
				options,
			})
			return
		}

		const mirroredMaterials: string | FaceMaterialMap =
			typeof materials === 'string'
				? materials
				: {
						...materials,
						left: materials.right ?? materials.default,
						right: materials.left ?? materials.default,
					}

		this.addHexahedron({
			bottomBackLeft: mapPoint(bottomBackOuter),
			bottomBackRight: mapPoint(bottomBackInner),
			bottomFrontRight: mapPoint(bottomFrontInner),
			bottomFrontLeft: mapPoint(bottomFrontOuter),
			topBackLeft: mapPoint(topBackOuter),
			topBackRight: mapPoint(topBackInner),
			topFrontRight: mapPoint(topFrontInner),
			topFrontLeft: mapPoint(topFrontOuter),
			materials: mirroredMaterials,
			partIdentifier,
			options,
		})
	}

	addBox({
		minForward,
		maxForward,
		minRight,
		maxRight,
		minUp,
		maxUp,
		materials,
		partIdentifier,
		options = {},
	}: {
		minForward: number
		maxForward: number
		minRight: number
		maxRight: number
		minUp: number
		maxUp: number
		materials: string | FaceMaterialMap
		partIdentifier: string
		options?: MeshFaceOptions
	}): void {
		this.addHexahedron({
			bottomBackLeft: { forward: minForward, right: minRight, up: minUp },
			bottomBackRight: { forward: minForward, right: maxRight, up: minUp },
			bottomFrontRight: { forward: maxForward, right: maxRight, up: minUp },
			bottomFrontLeft: { forward: maxForward, right: minRight, up: minUp },
			topBackLeft: { forward: minForward, right: minRight, up: maxUp },
			topBackRight: { forward: minForward, right: maxRight, up: maxUp },
			topFrontRight: { forward: maxForward, right: maxRight, up: maxUp },
			topFrontLeft: { forward: maxForward, right: minRight, up: maxUp },
			materials,
			partIdentifier,
			options,
		})
	}

	addCylinderAlongForward({
		backForward,
		frontForward,
		rightCenter,
		upCenter,
		backRadius,
		frontRadius,
		segments = 12,
		bodyMaterial,
		frontCapMaterial,
		backCapMaterial,
		partIdentifier,
		options = {},
	}: {
		backForward: number
		frontForward: number
		rightCenter: number
		upCenter: number
		backRadius: number
		frontRadius: number
		segments?: number
		bodyMaterial: string
		frontCapMaterial?: string
		backCapMaterial?: string
		partIdentifier: string
		options?: MeshFaceOptions
	}): void {
		const backRing: Vector3D[] = []
		const frontRing: Vector3D[] = []

		for (let index = 0; index < segments; index += 1) {
			const angle = (index / segments) * Math.PI * 2 + Math.PI / segments
			const cosAngle = Math.cos(angle)
			const sinAngle = Math.sin(angle)
			backRing.push({
				forward: backForward,
				right: rightCenter + cosAngle * backRadius,
				up: upCenter + sinAngle * backRadius,
			})
			frontRing.push({
				forward: frontForward,
				right: rightCenter + cosAngle * frontRadius,
				up: upCenter + sinAngle * frontRadius,
			})
		}

		for (let index = 0; index < segments; index += 1) {
			const nextIndex = (index + 1) % segments
			this.addPolygon(
				[
					backRing[index],
					frontRing[index],
					frontRing[nextIndex],
					backRing[nextIndex],
				],
				bodyMaterial,
				partIdentifier,
				options,
			)
		}

		if (frontCapMaterial) {
			this.addPolygon(frontRing, frontCapMaterial, partIdentifier, options)
		}
		if (backCapMaterial) {
			this.addPolygon(
				[...backRing].reverse(),
				backCapMaterial,
				partIdentifier,
				options,
			)
		}
	}

	addBeveledSurfaceDecal({
		vertices,
		normalOffset = 0.04,
		material,
		partIdentifier,
		options = {},
	}: {
		vertices: Vector3D[]
		normalOffset?: number
		material: string
		partIdentifier: string
		options?: MeshFaceOptions
	}): void {
		const normal = computeFaceNormal(vertices)
		const offsetVertices = vertices.map(vertex =>
			addVectors(vertex, scaleVector(normal, normalOffset)),
		)
		this.addPolygon(offsetVertices, material, partIdentifier, {
			...options,
			isDecal: true,
		})
	}
}

export interface PixelRamp {
	stops: [
		[number, number, number],
		[number, number, number],
		[number, number, number],
		[number, number, number],
		[number, number, number],
	]
	isEmissive?: boolean
}

export interface PixelBufferResult {
	width: number
	height: number
	rgba: Uint8ClampedArray
}

const BAYER_2X2 = [
	[-0.3, 0.2],
	[0.3, -0.2],
]

export function rasterizeMeshToPixelArt({
	faces,
	camera,
	width,
	height,
	palettes,
	keyLightDirection,
	outlineRgb = [22, 16, 44],
	creaseRgb = [38, 22, 64],
	detailMode = 'standard',
}: {
	faces: MeshFace[]
	camera: IsometricCamera
	width: number
	height: number
	palettes: Record<string, PixelRamp>
	keyLightDirection: Vector3D
	outlineRgb?: [number, number, number]
	creaseRgb?: [number, number, number]
	detailMode?: 'standard' | 'high'
}): PixelBufferResult {
	const totalPixels = width * height
	const depthBuffer = new Float32Array(totalPixels)
	depthBuffer.fill(-1e9)
	const materialIndexBuffer = new Int16Array(totalPixels)
	materialIndexBuffer.fill(-1)
	const partIndexBuffer = new Int16Array(totalPixels)
	partIndexBuffer.fill(-1)
	const shadeBuffer = new Float32Array(totalPixels)
	const normalForwardBuffer = new Float32Array(totalPixels)
	const normalRightBuffer = new Float32Array(totalPixels)
	const normalUpBuffer = new Float32Array(totalPixels)
	const emissiveBuffer = new Uint8Array(totalPixels)
	const decalBuffer = new Uint8Array(totalPixels)
	const skipOutlineBuffer = new Uint8Array(totalPixels)

	const materialNames = Object.keys(palettes)
	const materialNameToIndex = new Map<string, number>()
	materialNames.forEach((name, index) => materialNameToIndex.set(name, index))

	const partNameToIndex = new Map<string, number>()
	const resolvePartIndex = (partName: string): number => {
		const existing = partNameToIndex.get(partName)
		if (existing !== undefined) {
			return existing
		}
		const created = partNameToIndex.size
		partNameToIndex.set(partName, created)
		return created
	}

	const normalizedLight = normalizeVector(keyLightDirection)
	const secondaryLight = normalizeVector({ forward: -0.25, right: -0.6, up: 0.76 })

	for (const face of faces) {
		const normal = computeFaceNormal(face.vertices)
		const facingCamera = dotProduct(normal, camera.viewDirection)
		if (!face.forceDoubleSided && facingCamera <= 0.01) {
			continue
		}

		const materialIndex = materialNameToIndex.get(face.material)
		if (materialIndex === undefined) {
			continue
		}
		const partIndex = resolvePartIndex(face.partIdentifier)
		const projected = face.vertices.map(vertex => projectPoint(camera, vertex))

		const keyDiffuse = Math.max(0, dotProduct(normal, normalizedLight))
		const fillDiffuse = Math.max(0, dotProduct(normal, secondaryLight))
		const upwardBoost = Math.max(0, normal.up) * 0.14
		const rawShade =
			keyDiffuse * 0.64 +
			fillDiffuse * 0.14 +
			upwardBoost +
			(face.shadeBias ?? 0)
		const clampedShade = Math.max(0, Math.min(1, rawShade))
		const depthOffset = face.isDecal ? 0.09 : 0

		for (let fanIndex = 1; fanIndex < projected.length - 1; fanIndex += 1) {
			rasterizeTriangle({
				vertexA: projected[0],
				vertexB: projected[fanIndex],
				vertexC: projected[fanIndex + 1],
				width,
				height,
				depthBuffer,
				materialIndexBuffer,
				partIndexBuffer,
				shadeBuffer,
				normalForwardBuffer,
				normalRightBuffer,
				normalUpBuffer,
				emissiveBuffer,
				decalBuffer,
				skipOutlineBuffer,
				materialIndex,
				partIndex,
				shade: clampedShade,
				normalForward: normal.forward,
				normalRight: normal.right,
				normalUp: normal.up,
				depthOffset,
				isEmissive: Boolean(face.isEmissive || palettes[face.material].isEmissive),
				isDecal: Boolean(face.isDecal),
				skipOutline: Boolean(face.skipOutline),
			})
		}
	}

	const isHighDetail = detailMode === 'high'
	const rgba = new Uint8ClampedArray(totalPixels * 4)

	for (let pixelY = 0; pixelY < height; pixelY += 1) {
		for (let pixelX = 0; pixelX < width; pixelX += 1) {
			const cellIndex = pixelY * width + pixelX
			const materialIndex = materialIndexBuffer[cellIndex]
			const rgbaOffset = cellIndex * 4

			if (materialIndex < 0) {
				if (
					hasSolidNeighbor(
						materialIndexBuffer,
						skipOutlineBuffer,
						width,
						height,
						pixelX,
						pixelY,
						isHighDetail,
					)
				) {
					rgba[rgbaOffset] = outlineRgb[0]
					rgba[rgbaOffset + 1] = outlineRgb[1]
					rgba[rgbaOffset + 2] = outlineRgb[2]
					rgba[rgbaOffset + 3] = 255
				}
				continue
			}

			const palette = palettes[materialNames[materialIndex]]
			const isEmissive = emissiveBuffer[cellIndex] === 1
			const isDecal = decalBuffer[cellIndex] === 1
			const currentPart = partIndexBuffer[cellIndex]
			const currentDepth = depthBuffer[cellIndex]

			// Detect structural ink crease between overlapping parts or sharp normal folds
			if (!isEmissive && !isDecal && skipOutlineBuffer[cellIndex] === 0) {
				const hasForegroundSeam = hasCloserNeighborPart({
					materialIndexBuffer,
					partIndexBuffer,
					depthBuffer,
					decalBuffer,
					width,
					height,
					pixelX,
					pixelY,
					currentPart,
					currentDepth,
				})
				const hasNormalCrease =
					isHighDetail &&
					hasSharpNormalOrPartCrease({
						materialIndexBuffer,
						partIndexBuffer,
						decalBuffer,
						skipOutlineBuffer,
						normalForwardBuffer,
						normalRightBuffer,
						normalUpBuffer,
						width,
						height,
						pixelX,
						pixelY,
						currentPart,
						currentCellIndex: cellIndex,
					})
				if (hasForegroundSeam || hasNormalCrease) {
					rgba[rgbaOffset] = creaseRgb[0]
					rgba[rgbaOffset + 1] = creaseRgb[1]
					rgba[rgbaOffset + 2] = creaseRgb[2]
					rgba[rgbaOffset + 3] = 255
					continue
				}
			}

			let shadeValue = shadeBuffer[cellIndex]

			// Subtle vertical depth-light falloff in high-detail mode so curved hulls feel dimensional
			if (isHighDetail && !isEmissive) {
				const screenVerticalBias = (0.5 - pixelY / Math.max(1, height)) * 0.14
				shadeValue = Math.max(0, Math.min(1, shadeValue + screenVerticalBias))
			}

			// 1px directional bevel highlight along upper-left facing ridges and internal fold edges
			if (!isEmissive && !isDecal && normalUpBuffer[cellIndex] > 0.25) {
				const topNeighborIndex =
					pixelY > 0 ? (pixelY - 1) * width + pixelX : -1
				const leftNeighborIndex =
					pixelX > 0 ? pixelY * width + (pixelX - 1) : -1
				const isTopEdge =
					topNeighborIndex < 0 ||
					materialIndexBuffer[topNeighborIndex] < 0 ||
					(partIndexBuffer[topNeighborIndex] !== currentPart &&
						depthBuffer[topNeighborIndex] < currentDepth - 0.14) ||
					(isHighDetail &&
						topNeighborIndex >= 0 &&
						materialIndexBuffer[topNeighborIndex] >= 0 &&
						decalBuffer[topNeighborIndex] === 0 &&
						computeNeighborNormalDot(
							normalForwardBuffer,
							normalRightBuffer,
							normalUpBuffer,
							cellIndex,
							topNeighborIndex,
						) < 0.55)
				const isLeftEdge =
					leftNeighborIndex < 0 ||
					materialIndexBuffer[leftNeighborIndex] < 0 ||
					(partIndexBuffer[leftNeighborIndex] !== currentPart &&
						depthBuffer[leftNeighborIndex] < currentDepth - 0.14) ||
					(isHighDetail &&
						leftNeighborIndex >= 0 &&
						materialIndexBuffer[leftNeighborIndex] >= 0 &&
						decalBuffer[leftNeighborIndex] === 0 &&
						computeNeighborNormalDot(
							normalForwardBuffer,
							normalRightBuffer,
							normalUpBuffer,
							cellIndex,
							leftNeighborIndex,
						) < 0.55)
				if (isTopEdge || isLeftEdge) {
					shadeValue = Math.min(1, shadeValue + (isHighDetail ? 0.28 : 0.34))
				}
			}

			const bayerBias =
				BAYER_2X2[pixelY & 1][pixelX & 1] * (isHighDetail ? 0.045 : 0.085)
			const clampedShadeValue = Math.max(0, Math.min(1, shadeValue + bayerBias))
			const rgb = isHighDetail
				? sampleSteppedHiBitRamp(palette.stops, clampedShadeValue)
				: palette.stops[
						Math.max(0, Math.min(4, Math.round((1 - clampedShadeValue) * 4)))
					]

			rgba[rgbaOffset] = rgb[0]
			rgba[rgbaOffset + 1] = rgb[1]
			rgba[rgbaOffset + 2] = rgb[2]
			rgba[rgbaOffset + 3] = 255
		}
	}

	return { width, height, rgba }
}

function sampleSteppedHiBitRamp(
	stops: PixelRamp['stops'],
	shadeValue: number,
): [number, number, number] {
	// 12 crisp hi-bit tone steps across the 5 hue-shifted stops for rich retro shading without blurry gradients
	const steppedShade = Math.round(shadeValue * 11) / 11
	const position = (1 - steppedShade) * 4
	const lowerIndex = Math.max(0, Math.min(4, Math.floor(position)))
	const upperIndex = Math.max(0, Math.min(4, Math.ceil(position)))
	const ratio = position - lowerIndex
	const lowerRgb = stops[lowerIndex]
	const upperRgb = stops[upperIndex]
	return [
		Math.round(lowerRgb[0] + (upperRgb[0] - lowerRgb[0]) * ratio),
		Math.round(lowerRgb[1] + (upperRgb[1] - lowerRgb[1]) * ratio),
		Math.round(lowerRgb[2] + (upperRgb[2] - lowerRgb[2]) * ratio),
	]
}

function computeNeighborNormalDot(
	normalForwardBuffer: Float32Array,
	normalRightBuffer: Float32Array,
	normalUpBuffer: Float32Array,
	firstIndex: number,
	secondIndex: number,
): number {
	return (
		normalForwardBuffer[firstIndex] * normalForwardBuffer[secondIndex] +
		normalRightBuffer[firstIndex] * normalRightBuffer[secondIndex] +
		normalUpBuffer[firstIndex] * normalUpBuffer[secondIndex]
	)
}

function hasSharpNormalOrPartCrease({
	materialIndexBuffer,
	partIndexBuffer,
	decalBuffer,
	skipOutlineBuffer,
	normalForwardBuffer,
	normalRightBuffer,
	normalUpBuffer,
	width,
	height,
	pixelX,
	pixelY,
	currentPart,
	currentCellIndex,
}: {
	materialIndexBuffer: Int16Array
	partIndexBuffer: Int16Array
	decalBuffer: Uint8Array
	skipOutlineBuffer: Uint8Array
	normalForwardBuffer: Float32Array
	normalRightBuffer: Float32Array
	normalUpBuffer: Float32Array
	width: number
	height: number
	pixelX: number
	pixelY: number
	currentPart: number
	currentCellIndex: number
}): boolean {
	// Checking only right & bottom neighbors draws crisp single-pixel 1px internal ink lines
	const neighbors = [
		[1, 0],
		[0, 1],
	]
	for (const [deltaX, deltaY] of neighbors) {
		const neighborX = pixelX + deltaX
		const neighborY = pixelY + deltaY
		if (neighborX >= width || neighborY >= height) {
			continue
		}
		const neighborIndex = neighborY * width + neighborX
		if (
			materialIndexBuffer[neighborIndex] < 0 ||
			decalBuffer[neighborIndex] === 1 ||
			skipOutlineBuffer[neighborIndex] === 1
		) {
			continue
		}
		const normalDot = computeNeighborNormalDot(
			normalForwardBuffer,
			normalRightBuffer,
			normalUpBuffer,
			currentCellIndex,
			neighborIndex,
		)
		if (normalDot < 0.62) {
			return true
		}
		if (partIndexBuffer[neighborIndex] !== currentPart && normalDot < 0.92) {
			return true
		}
	}
	return false
}

function rasterizeTriangle({
	vertexA,
	vertexB,
	vertexC,
	width,
	height,
	depthBuffer,
	materialIndexBuffer,
	partIndexBuffer,
	shadeBuffer,
	normalForwardBuffer,
	normalRightBuffer,
	normalUpBuffer,
	emissiveBuffer,
	decalBuffer,
	skipOutlineBuffer,
	materialIndex,
	partIndex,
	shade,
	normalForward,
	normalRight,
	normalUp,
	depthOffset,
	isEmissive,
	isDecal,
	skipOutline,
}: {
	vertexA: ProjectedPoint
	vertexB: ProjectedPoint
	vertexC: ProjectedPoint
	width: number
	height: number
	depthBuffer: Float32Array
	materialIndexBuffer: Int16Array
	partIndexBuffer: Int16Array
	shadeBuffer: Float32Array
	normalForwardBuffer: Float32Array
	normalRightBuffer: Float32Array
	normalUpBuffer: Float32Array
	emissiveBuffer: Uint8Array
	decalBuffer: Uint8Array
	skipOutlineBuffer: Uint8Array
	materialIndex: number
	partIndex: number
	shade: number
	normalForward: number
	normalRight: number
	normalUp: number
	depthOffset: number
	isEmissive: boolean
	isDecal: boolean
	skipOutline: boolean
}): void {
	const minX = Math.max(0, Math.floor(Math.min(vertexA.x, vertexB.x, vertexC.x)))
	const maxX = Math.min(
		width - 1,
		Math.ceil(Math.max(vertexA.x, vertexB.x, vertexC.x)),
	)
	const minY = Math.max(0, Math.floor(Math.min(vertexA.y, vertexB.y, vertexC.y)))
	const maxY = Math.min(
		height - 1,
		Math.ceil(Math.max(vertexA.y, vertexB.y, vertexC.y)),
	)

	const denominator =
		(vertexB.y - vertexC.y) * (vertexA.x - vertexC.x) +
		(vertexC.x - vertexB.x) * (vertexA.y - vertexC.y)
	if (Math.abs(denominator) < 1e-5) {
		return
	}

	for (let pixelY = minY; pixelY <= maxY; pixelY += 1) {
		const sampleY = pixelY + 0.5
		for (let pixelX = minX; pixelX <= maxX; pixelX += 1) {
			const sampleX = pixelX + 0.5
			const weightA =
				((vertexB.y - vertexC.y) * (sampleX - vertexC.x) +
					(vertexC.x - vertexB.x) * (sampleY - vertexC.y)) /
				denominator
			const weightB =
				((vertexC.y - vertexA.y) * (sampleX - vertexC.x) +
					(vertexA.x - vertexC.x) * (sampleY - vertexC.y)) /
				denominator
			const weightC = 1 - weightA - weightB

			if (weightA < -0.001 || weightB < -0.001 || weightC < -0.001) {
				continue
			}

			const depth =
				weightA * vertexA.depth +
				weightB * vertexB.depth +
				weightC * vertexC.depth +
				depthOffset
			const cellIndex = pixelY * width + pixelX

			if (depth > depthBuffer[cellIndex]) {
				depthBuffer[cellIndex] = depth
				materialIndexBuffer[cellIndex] = materialIndex
				partIndexBuffer[cellIndex] = partIndex
				shadeBuffer[cellIndex] = shade
				normalForwardBuffer[cellIndex] = normalForward
				normalRightBuffer[cellIndex] = normalRight
				normalUpBuffer[cellIndex] = normalUp
				emissiveBuffer[cellIndex] = isEmissive ? 1 : 0
				decalBuffer[cellIndex] = isDecal ? 1 : 0
				skipOutlineBuffer[cellIndex] = skipOutline ? 1 : 0
			}
		}
	}
}

function hasSolidNeighbor(
	materialIndexBuffer: Int16Array,
	skipOutlineBuffer: Uint8Array,
	width: number,
	height: number,
	pixelX: number,
	pixelY: number,
	includeDiagonals = false,
): boolean {
	const offsets = includeDiagonals
		? [
				[-1, 0],
				[1, 0],
				[0, -1],
				[0, 1],
				[-1, -1],
				[1, -1],
				[-1, 1],
				[1, 1],
			]
		: [
				[-1, 0],
				[1, 0],
				[0, -1],
				[0, 1],
			]
	for (const [deltaX, deltaY] of offsets) {
		const neighborX = pixelX + deltaX
		const neighborY = pixelY + deltaY
		if (
			neighborX < 0 ||
			neighborX >= width ||
			neighborY < 0 ||
			neighborY >= height
		) {
			continue
		}
		const neighborIndex = neighborY * width + neighborX
		if (
			materialIndexBuffer[neighborIndex] >= 0 &&
			skipOutlineBuffer[neighborIndex] === 0
		) {
			return true
		}
	}
	return false
}

function hasCloserNeighborPart({
	materialIndexBuffer,
	partIndexBuffer,
	depthBuffer,
	decalBuffer,
	width,
	height,
	pixelX,
	pixelY,
	currentPart,
	currentDepth,
}: {
	materialIndexBuffer: Int16Array
	partIndexBuffer: Int16Array
	depthBuffer: Float32Array
	decalBuffer: Uint8Array
	width: number
	height: number
	pixelX: number
	pixelY: number
	currentPart: number
	currentDepth: number
}): boolean {
	const offsets = [
		[1, 0],
		[0, 1],
		[-1, 0],
		[0, -1],
	]
	for (const [deltaX, deltaY] of offsets) {
		const neighborX = pixelX + deltaX
		const neighborY = pixelY + deltaY
		if (
			neighborX < 0 ||
			neighborX >= width ||
			neighborY < 0 ||
			neighborY >= height
		) {
			continue
		}
		const neighborIndex = neighborY * width + neighborX
		if (
			materialIndexBuffer[neighborIndex] >= 0 &&
			decalBuffer[neighborIndex] === 0 &&
			partIndexBuffer[neighborIndex] !== currentPart &&
			depthBuffer[neighborIndex] > currentDepth + 0.16
		) {
			return true
		}
	}
	return false
}

export interface ProjectedVectorFace {
	points: ProjectedPoint[]
	pathData: string
	centroidDepth: number
	minDepth: number
	maxDepth: number
	normal: Vector3D
	material: string
	partIdentifier: string
	layerOrder: number
	shadeBias: number
	isDecal: boolean
	isEmissive: boolean
	skipOutline: boolean
	highlightTopEdge: boolean
}

export function projectMeshToSortedVectorFaces({
	faces,
	camera,
}: {
	faces: MeshFace[]
	camera: IsometricCamera
}): ProjectedVectorFace[] {
	const projectedFaces: ProjectedVectorFace[] = []

	for (const face of faces) {
		const normal = computeFaceNormal(face.vertices)
		const facingCamera = dotProduct(normal, camera.viewDirection)
		if (!face.forceDoubleSided && facingCamera <= 0.015) {
			continue
		}

		const points = face.vertices.map(vertex => projectPoint(camera, vertex))
		let sumDepth = 0
		let minDepth = Infinity
		let maxDepth = -Infinity
		for (const point of points) {
			sumDepth += point.depth
			if (point.depth < minDepth) minDepth = point.depth
			if (point.depth > maxDepth) maxDepth = point.depth
		}
		const centroidDepth =
			sumDepth / points.length + (face.isDecal ? 0.08 : 0)

		const pathData =
			points
				.map(
					(point, index) =>
						`${index === 0 ? 'M' : 'L'} ${point.x.toFixed(2)} ${point.y.toFixed(2)}`,
				)
				.join(' ') + ' Z'

		projectedFaces.push({
			points,
			pathData,
			centroidDepth,
			minDepth,
			maxDepth,
			normal,
			material: face.material,
			partIdentifier: face.partIdentifier,
			layerOrder: face.layerOrder,
			shadeBias: face.shadeBias ?? 0,
			isDecal: Boolean(face.isDecal),
			isEmissive: Boolean(face.isEmissive),
			skipOutline: Boolean(face.skipOutline),
			highlightTopEdge: Boolean(face.highlightTopEdge),
		})
	}

	projectedFaces.sort((first, second) => {
		if (first.layerOrder !== second.layerOrder) {
			return first.layerOrder - second.layerOrder
		}
		if (first.isDecal !== second.isDecal && Math.abs(first.centroidDepth - second.centroidDepth) < 0.25) {
			return first.isDecal ? 1 : -1
		}
		return first.centroidDepth - second.centroidDepth
	})

	return projectedFaces
}

export interface GeodesicTriangle {
	vertexA: Vector3D
	vertexB: Vector3D
	vertexC: Vector3D
}

export function generateGeodesicUnitTriangles(
	subdivisions: 0 | 1 | 2,
): GeodesicTriangle[] {
	const goldenRatio = (1 + Math.sqrt(5)) / 2
	const rawVertices: Vector3D[] = [
		{ forward: -1, right: goldenRatio, up: 0 },
		{ forward: 1, right: goldenRatio, up: 0 },
		{ forward: -1, right: -goldenRatio, up: 0 },
		{ forward: 1, right: -goldenRatio, up: 0 },
		{ forward: 0, right: -1, up: goldenRatio },
		{ forward: 0, right: 1, up: goldenRatio },
		{ forward: 0, right: -1, up: -goldenRatio },
		{ forward: 0, right: 1, up: -goldenRatio },
		{ forward: goldenRatio, right: 0, up: -1 },
		{ forward: goldenRatio, right: 0, up: 1 },
		{ forward: -goldenRatio, right: 0, up: -1 },
		{ forward: -goldenRatio, right: 0, up: 1 },
	].map(normalizeVector)

	const icosahedronIndices: Array<[number, number, number]> = [
		[0, 11, 5],
		[0, 5, 1],
		[0, 1, 7],
		[0, 7, 10],
		[0, 10, 11],
		[1, 5, 9],
		[5, 11, 4],
		[11, 10, 2],
		[10, 7, 6],
		[7, 1, 8],
		[3, 9, 4],
		[3, 4, 2],
		[3, 2, 6],
		[3, 6, 8],
		[3, 8, 9],
		[4, 9, 5],
		[2, 4, 11],
		[6, 2, 10],
		[8, 6, 7],
		[9, 8, 1],
	]

	let triangles: GeodesicTriangle[] = icosahedronIndices.map(
		([indexA, indexB, indexC]) => {
			const vertexA = rawVertices[indexA]
			const vertexB = rawVertices[indexB]
			const vertexC = rawVertices[indexC]
			const normal = computeFaceNormal([vertexA, vertexB, vertexC])
			const centroid = addVectors(addVectors(vertexA, vertexB), vertexC)
			if (dotProduct(normal, centroid) < 0) {
				return { vertexA, vertexB: vertexC, vertexC: vertexB }
			}
			return { vertexA, vertexB, vertexC }
		},
	)

	for (let step = 0; step < subdivisions; step += 1) {
		const nextTriangles: GeodesicTriangle[] = []
		for (const triangle of triangles) {
			const midpointAB = normalizeVector(
				addVectors(triangle.vertexA, triangle.vertexB),
			)
			const midpointBC = normalizeVector(
				addVectors(triangle.vertexB, triangle.vertexC),
			)
			const midpointCA = normalizeVector(
				addVectors(triangle.vertexC, triangle.vertexA),
			)
			nextTriangles.push(
				{
					vertexA: triangle.vertexA,
					vertexB: midpointAB,
					vertexC: midpointCA,
				},
				{
					vertexA: triangle.vertexB,
					vertexB: midpointBC,
					vertexC: midpointAB,
				},
				{
					vertexA: triangle.vertexC,
					vertexB: midpointCA,
					vertexC: midpointBC,
				},
				{
					vertexA: midpointAB,
					vertexB: midpointBC,
					vertexC: midpointCA,
				},
			)
		}
		triangles = nextTriangles
	}

	return triangles
}

