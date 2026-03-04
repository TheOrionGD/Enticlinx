def calculate_average_confidence(entities: list) -> float:
    if not entities:
        return 0.0
    total = sum(entity.get("confidence", 0.0) if isinstance(entity, dict) else getattr(entity, 'confidence', 0.0) for entity in entities)
    return total / len(entities)
