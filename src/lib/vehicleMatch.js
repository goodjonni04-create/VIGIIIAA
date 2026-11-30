// MobileNet está entrenado sobre ImageNet: reconoce el TIPO general de
// vehículo (sedán, SUV, pickup, deportivo, etc.), no la marca ni el
// modelo exacto — eso requeriría entrenar un modelo propio con fotos
// etiquetadas de tu flota (por ejemplo con Google Teachable Machine).

export const VEHICLE_CATEGORIES = [
  'Sedán', 'SUV / Todoterreno', 'Pickup', 'Furgoneta',
  'Deportivo', 'Convertible', 'Moto', 'Bus / Van de pasajeros', 'Camión', 'Otro',
]

// Orden importa: la primera regla que coincide gana.
const RULES = [
  [/jeep|landrover|land.rover|mobile home/i, 'SUV / Todoterreno'],
  [/pickup/i, 'Pickup'],
  [/minivan|moving van|police van|van, wagon/i, 'Furgoneta'],
  [/convertible/i, 'Convertible'],
  [/sports car|racer|racing|race car|go-kart/i, 'Deportivo'],
  [/moped|scooter|motorcycle|crash helmet/i, 'Moto'],
  [/school bus|trolleybus|trolley coach|minibus|streetcar|tram/i, 'Bus / Van de pasajeros'],
  [/trailer truck|garbage truck|dustcart|tow truck|wrecker|fire engine|fire truck|ambulance/i, 'Camión'],
  [/limousine|limo|cab, hack|taxi|station wagon|estate car|beach wagon|Model T|grille|car wheel/i, 'Sedán'],
]

export function classToVehicleCategory(className) {
  for (const [pattern, category] of RULES) {
    if (pattern.test(className)) return category
  }
  return null
}

export function isVehiclePrediction(className) {
  return classToVehicleCategory(className) !== null || /\bcar\b|automobile|vehicle/i.test(className)
}

// En vez de fiarse solo de la clase Nº1 (que a veces es "car wheel" o "grille"),
// suma la probabilidad de TODAS las clases del top-N que pertenecen a un mismo
// tipo de vehículo. Devuelve el tipo más probable, cuánta probabilidad total
// corresponde a vehículos y si la imagen parece de un vehículo.
export function summarizeVehicle(predictions) {
  const byCategory = {}
  let vehicleScore = 0
  for (const p of predictions) {
    const category = classToVehicleCategory(p.className) || (isVehiclePrediction(p.className) ? 'Sedán' : null)
    if (!category) continue
    byCategory[category] = (byCategory[category] || 0) + p.probability
    vehicleScore += p.probability
  }
  const ranked = Object.entries(byCategory).sort((a, b) => b[1] - a[1])
  return {
    category: ranked[0]?.[0] || null,
    categoryScore: ranked[0]?.[1] || 0,
    vehicleScore,
    isVehicle: vehicleScore >= 0.2,
    ranked,
  }
}
