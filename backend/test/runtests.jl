using MyApp, Test
import Genie
import HTTP

json_body(response) = Genie.JSONParser.parse(String(response.body))

include("handler.jl")
include("http_api.jl")
