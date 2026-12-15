from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field, StrictBool

from simulation.engine import SCENARIOS, simulate
from ..deps import get_current_user

router = APIRouter(prefix="/api", dependencies=[Depends(get_current_user)])


class Defenses(BaseModel):
    model_config = ConfigDict(extra="forbid")
    waf: StrictBool = False
    parameterized: StrictBool = False
    output_encoding: StrictBool = False
    rbac: StrictBool = False


class SimulationRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    scenario_id: str
    payload: str | None = Field(default=None, max_length=512)
    defenses: Defenses


@router.get("/scenarios")
def scenarios() -> list[dict]:
    return list(SCENARIOS.values())


@router.get("/scenarios/{scenario_id}")
def scenario_details(scenario_id: str) -> dict:
    if scenario_id not in SCENARIOS:
        raise HTTPException(404, "Unknown scenario.")
    return SCENARIOS[scenario_id]


@router.post("/simulate")
def run_simulation(data: SimulationRequest) -> dict:
    scenario_details(data.scenario_id)
    return simulate(data.scenario_id, data.defenses.model_dump(), data.payload)
