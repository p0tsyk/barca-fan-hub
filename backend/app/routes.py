from flask import Blueprint, jsonify, request

from .auth import get_current_user, require_role
from .extensions import db
from .models import (Comment, DeliveryRegion, Lineup, LineupItem, LineupLike,
                     Match, MatchVote, Order, OrderItem, Player, Post,
                     Product, ProductVariant, Source, Team, User)

api = Blueprint("api", __name__)


@api.get("/health")
def health():
    return jsonify({"status": "ok"})


@api.get("/users")
@get_current_user
@require_role("admin")
def list_users():
    """Пример защищённого эндпоинта с проверкой роли (403 без прав)."""
    users = User.query.order_by(User.id).all()
    return jsonify([{"id": u.id, "username": u.username,
                     "role": u.role, "is_active": u.is_active} for u in users])


@api.get("/posts")
def list_posts():
    query = Post.query.filter_by(status="published")
    post_type = request.args.get("type")
    if post_type in ("official", "insider"):
        query = query.filter_by(post_type=post_type)
    posts = query.order_by(Post.created_at.desc()).all()
    return jsonify([p.to_dict() for p in posts])


@api.get("/posts/<int:post_id>/comments")
def get_comments(post_id):
    comments = Comment.query.filter_by(post_id=post_id, is_hidden=False).order_by(
        Comment.created_at.desc()).all()
    result = []
    for c in comments:
        author = db.session.get(User, c.user_id)
        result.append({
            "id": c.id,
            "content": c.content,
            "created_at": str(c.created_at),
            "author": author.username if author else "Аноним",
        })
    return jsonify(result)


@api.post("/posts/<int:post_id>/comments")
@get_current_user
def add_comment(post_id):
    data = request.get_json(silent=True) or {}
    content = (data.get("content") or "").strip()
    if not content:
        return jsonify({"error": "Комментарий не может быть пустым"}), 400
    comment = Comment(user_id=request.user_id, post_id=post_id, content=content)
    db.session.add(comment)
    db.session.commit()
    return jsonify({
        "id": comment.id,
        "content": comment.content,
        "created_at": str(comment.created_at),
        "author": request.username,
    }), 201


@api.get("/sources")
def list_sources():
    return jsonify([s.to_dict() for s in Source.query.all()])


@api.get("/teams")
def list_teams():
    return jsonify([{"id": t.id, "name": t.name, "logo_url": t.logo_url}
                    for t in Team.query.all()])


@api.get("/matches")
def list_matches():
    query = Match.query
    status = request.args.get("status")
    if status:
        query = query.filter_by(status=status)
    matches = query.order_by(Match.kickoff_at.desc()).all()
    return jsonify([m.to_dict() for m in matches])


@api.get("/matches/<int:mid>")
def get_match(mid):
    m = Match.query.get_or_404(mid)
    d = m.to_dict()
    home = db.session.get(Team, m.home_team_id)
    away = db.session.get(Team, m.away_team_id)
    d["home_team_logo"] = home.logo_url if home else None
    d["away_team_logo"] = away.logo_url if away else None
    return jsonify(d)


@api.get("/matches/<int:mid>/votes")
def get_votes(mid):
    rows = db.session.query(
        MatchVote.player_id,
        Player.name,
        Player.shirt_number,
        db.func.avg(MatchVote.rating).label("avg_rating"),
        db.func.count(MatchVote.id).label("vote_count"),
    ).join(Player, Player.id == MatchVote.player_id).filter(
        MatchVote.match_id == mid
    ).group_by(
        MatchVote.player_id, Player.name, Player.shirt_number
    ).order_by(db.func.avg(MatchVote.rating).desc()).all()
    return jsonify([
        {"player_id": r.player_id, "name": r.name,
         "shirt_number": r.shirt_number,
         "avg_rating": round(float(r.avg_rating), 2),
         "vote_count": r.vote_count}
        for r in rows
    ])


@api.post("/matches/<int:mid>/vote")
@get_current_user
def vote_player(mid):
    data = request.get_json(silent=True) or {}
    player_id = data.get("player_id")
    rating = data.get("rating")
    if not player_id or not rating:
        return jsonify({"error": "Нужны player_id и rating"}), 400
    try:
        rating = int(rating)
    except (TypeError, ValueError):
        return jsonify({"error": "Рейтинг должен быть числом"}), 400
    if not 1 <= rating <= 10:
        return jsonify({"error": "Рейтинг должен быть от 1 до 10"}), 400
    existing = MatchVote.query.filter_by(
        match_id=mid, user_id=request.user_id, player_id=player_id).first()
    if existing:
        return jsonify({"error": "Вы уже голосовали за этого игрока"}), 409
    vote = MatchVote(match_id=mid, user_id=request.user_id,
                     player_id=player_id, rating=rating)
    db.session.add(vote)
    db.session.commit()
    return jsonify({"ok": True, "rating": rating}), 201


@api.get("/players")
def list_players():
    query = Player.query
    group = request.args.get("group")
    if group:
        query = query.filter_by(position_group=group)
    players = query.order_by(Player.shirt_number).all()
    return jsonify([p.to_dict() for p in players])


@api.get("/players/<int:pid>/stats")
def player_stats(pid):
    rows = db.session.query(
        MatchVote.match_id,
        Match.competition,
        Match.kickoff_at,
        db.func.avg(MatchVote.rating).label("avg_rating"),
        db.func.count(MatchVote.id).label("cnt"),
    ).join(Match, Match.id == MatchVote.match_id).filter(
        MatchVote.player_id == pid
    ).group_by(MatchVote.match_id, Match.competition,
               Match.kickoff_at).order_by(Match.kickoff_at.desc()).all()
    overall = db.session.query(
        db.func.avg(MatchVote.rating), db.func.count(MatchVote.id)
    ).filter_by(player_id=pid).one()
    return jsonify({
        "avg_rating": round(float(overall[0]), 2) if overall[0] else None,
        "votes_total": overall[1] or 0,
        "by_match": [{"match_id": r.match_id, "competition": r.competition,
                      "kickoff_at": str(r.kickoff_at),
                      "avg_rating": round(float(r.avg_rating), 2), "votes": r.cnt}
                     for r in rows],
    })


@api.get("/products")
def list_products():
    return jsonify([p.to_dict() for p in
                    Product.query.filter_by(is_available=True).all()])


@api.get("/delivery-regions")
def list_regions():
    return jsonify([r.to_dict() for r in DeliveryRegion.query.all()])


@api.post("/orders")
@get_current_user
def create_order():
    data = request.get_json(silent=True) or {}
    raw_items = data.get("items") or []
    region = DeliveryRegion.query.get(data.get("delivery_region_id"))
    if not raw_items:
        return jsonify({"error": "Корзина пуста"}), 400

    pairs = []
    for it in raw_items:
        variant = ProductVariant.query.get(it.get("variant_id"))
        qty = int(it.get("quantity") or 1)
        if not variant or qty < 1:
            return jsonify({"error": "Некорректный товар в корзине"}), 400
        pairs.append((variant, qty))

    for variant, qty in pairs:
        if variant.stock < qty:
            return jsonify({"error": f"Недостаточно на складе (размер {variant.size})"}), 409

    order = Order(user_id=request.user_id,
                  delivery_region_id=region.id if region else None,
                  delivery_price=region.base_price if region else 0)
    total = float(region.base_price) if region else 0.0
    for variant, qty in pairs:
        order.items.append(OrderItem(variant_id=variant.id, quantity=qty,
                                     price_at_purchase=variant.product.price))
        total += float(variant.product.price) * qty
    order.total_price = total

    db.session.add(order)
    db.session.flush()
    for variant, qty in pairs:
        variant.stock -= qty
    order.tracking_number = f"BFH-{order.id:06d}"
    db.session.commit()
    return jsonify({"id": order.id, "tracking_number": order.tracking_number,
                    "total_price": float(order.total_price)}), 201


@api.get("/orders")
@get_current_user
def my_orders():
    orders = Order.query.filter_by(user_id=request.user_id).order_by(
        Order.created_at.desc()).all()
    return jsonify([_order_dict(o) for o in orders])


@api.post("/lineups")
@get_current_user
def create_lineup():
    data = request.get_json(silent=True) or {}
    formation = data.get("formation") or "4-3-3"
    title = (data.get("title") or f"Мой {formation}")[:120]
    match_id = data.get("match_id")
    slots = data.get("slots") or {}

    if len(slots) != 11:
        return jsonify({"error": "Нужно ровно 11 игроков"}), 400

    lineup = Lineup(user_id=request.user_id, match_id=match_id,
                    formation=formation, title=title)
    db.session.add(lineup)
    db.session.flush()

    for role_label, player_id in slots.items():
        if player_id is None:
            continue
        player = Player.query.get(player_id)
        if not player:
            return jsonify({"error": f"Игрок #{player_id} не найден"}), 404
        db.session.add(LineupItem(
            lineup_id=lineup.id, player_id=player.id,
            role_label=role_label[:10], x=0, y=0))
    db.session.commit()
    return jsonify({"id": lineup.id, "title": lineup.title,
                    "formation": lineup.formation}), 201


@api.get("/lineups")
@get_current_user
def my_lineups():
    items = Lineup.query.filter_by(user_id=request.user_id).order_by(
        Lineup.created_at.desc()).all()
    return jsonify([_lineup_dict(l) for l in items])


@api.get("/lineups/public")
def public_lineups():
    items = Lineup.query.filter_by(is_public=True).order_by(
        Lineup.likes_count.desc(), Lineup.created_at.desc()).limit(20).all()
    return jsonify([_lineup_dict(l) for l in items])


@api.get("/lineups/<int:lid>")
def get_lineup(lid):
    l = Lineup.query.get_or_404(lid)
    return jsonify(_lineup_dict(l, with_items=True))


@api.delete("/lineups/<int:lid>")
@get_current_user
def delete_lineup(lid):
    l = Lineup.query.get_or_404(lid)
    if l.user_id != request.user_id:
        return jsonify({"error": "Не твой состав"}), 403
    db.session.delete(l)
    db.session.commit()
    return jsonify({"ok": True})


@api.post("/lineups/<int:lid>/like")
@get_current_user
def like_lineup(lid):
    lineup = Lineup.query.get_or_404(lid)
    existing = LineupLike.query.filter_by(
        lineup_id=lid, user_id=request.user_id).first()
    if existing:
        db.session.delete(existing)
        lineup.likes_count = max(0, (lineup.likes_count or 0) - 1)
        liked = False
    else:
        db.session.add(LineupLike(lineup_id=lid, user_id=request.user_id))
        lineup.likes_count = (lineup.likes_count or 0) + 1
        liked = True
    db.session.commit()
    return jsonify({"liked": liked, "likes_count": lineup.likes_count})


def _lineup_dict(l, with_items=False):
    author = db.session.get(User, l.user_id) if l.user_id else None
    d = {"id": l.id, "title": l.title, "formation": l.formation,
         "match_id": l.match_id, "is_public": l.is_public,
         "likes_count": l.likes_count,
         "created_at": str(l.created_at),
         "author": author.username if author else None}
    if with_items:
        d["items"] = [
            {"id": it.id, "player_id": it.player_id,
             "role_label": it.role_label, "x": it.x, "y": it.y,
             "player": it.player.to_dict() if it.player else None}
            for it in l.items
        ]
    return d


def _order_dict(o):
    items = []
    for i in o.items:
        # У OrderItem есть только variant_id, связи variant в модели нет:
        # получаем вариант через сессию, чтобы не было AttributeError.
        variant = db.session.get(ProductVariant, i.variant_id)
        product = variant.product if variant else None
        items.append({
            "product": product.name if product else None,
            "size": variant.size if variant else None,
            "quantity": i.quantity,
            "price": float(i.price_at_purchase),
        })
    return {"id": o.id, "status": o.status,
            "tracking_number": o.tracking_number,
            "delivery_price": float(o.delivery_price),
            "total_price": float(o.total_price),
            "created_at": str(o.created_at),
            "region": o.region.region if o.region else None,
            "items": items}