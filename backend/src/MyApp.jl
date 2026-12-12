module MyApp

import Genie
import HTTP
using Genie.Renderer.Json: json
using Genie.Router: route

stack() = json((frontend = "React", backend = "Julia"))

function handle_request(request, route_request = Genie.Server.setup_http_listener)
    response = if request.method in ("GET", "HEAD")
        result = route_request(request)
        if result.status == 404
            json((error = "Not found",); status = 404)
        elseif result.status >= 500
            json((error = "Internal server error",); status = 500)
        else
            result
        end
    else
        json((error = "Method not allowed",); status = 405,
            headers = HTTP.Headers(["Allow" => "GET, HEAD"]))
    end

    HTTP.removeheader!(response, "Server")
    for name in keys(Genie.config.cors_headers)
        HTTP.removeheader!(response, name)
    end
    HTTP.setheader!(response, "X-Content-Type-Options" => "nosniff")
    HTTP.setheader!(response, "Cache-Control" => "no-store")
    return response
end

function start(; port::Int = 8000)
    Genie.config.app_env = Genie.Configuration.PROD
    Genie.config.server_handle_static_files = false
    Genie.config.log_requests = false

    route(stack, "/api/stack"; named = :stack)
    route(stack, "/"; named = :legacy_stack)

    # Use HTTP's bounded request handler with Genie's router. This API has no upgrades.
    return HTTP.serve!(handle_request, "127.0.0.1", port;
        max_header_bytes = 16 * 1024, max_body_bytes = 1024,
        read_header_timeout = 5, read_timeout = 5, write_timeout = 5, idle_timeout = 30,
        allow_h2c = false)
end

function main()
    server = start()
    @info "Genie API listening at http://127.0.0.1:$(HTTP.port(server))"
    try
        wait(server)
    finally
        close(server)
    end
end

end
